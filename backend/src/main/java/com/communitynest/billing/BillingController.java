package com.communitynest.billing;

import com.communitynest.auth.CurrentUser;
import com.communitynest.common.ApiException;
import com.communitynest.config.AppProperties;
import com.stripe.Stripe;
import com.stripe.exception.SignatureVerificationException;
import com.stripe.model.Event;
import com.stripe.model.checkout.Session;
import com.stripe.net.Webhook;
import com.stripe.param.checkout.SessionCreateParams;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class BillingController {

    private static final Logger log = LoggerFactory.getLogger(BillingController.class);

    public record NewCharge(@NotNull Long unitId, Long leaseId, @NotBlank String description, String category,
                            @Positive long amountCents, @NotNull LocalDate dueDate) {}

    /** Bill every unit at once, e.g. a special assessment or this month's dues. */
    public record BulkCharge(@NotBlank String description, String category, @Positive long amountCents,
                             @NotNull LocalDate dueDate, List<Long> unitIds) {}

    public record ManualPayment(@Positive long amountCents, @NotBlank String method, String reference) {}

    private final InvoiceRepository invoices;
    private final PaymentRepository payments;
    private final BillingService billing;
    private final com.communitynest.community.UnitRepository units;
    private final AppProperties props;

    public BillingController(InvoiceRepository invoices, PaymentRepository payments, BillingService billing,
                             com.communitynest.community.UnitRepository units, AppProperties props) {
        this.invoices = invoices;
        this.payments = payments;
        this.billing = billing;
        this.units = units;
        this.props = props;
        if (props.stripe().secretKey() != null && !props.stripe().secretKey().isBlank()) {
            Stripe.apiKey = props.stripe().secretKey();
        }
    }

    // ------------------------------------------------------------ invoices

    @GetMapping("/invoices")
    @Transactional(readOnly = true)
    public Page<Invoice> list(@RequestParam(required = false) Long unitId,
                              @RequestParam(required = false) List<String> status,
                              @PageableDefault(size = 50, sort = "dueDate", direction = org.springframework.data.domain.Sort.Direction.DESC) Pageable pageable) {
        Long cid = CurrentUser.communityId();
        if (!CurrentUser.isStaff()) {
            Long myUnit = CurrentUser.get().unitId();
            if (myUnit == null) return Page.empty(pageable);
            return invoices.findByCommunityIdAndUnitId(cid, myUnit, pageable);
        }
        if (unitId != null) return invoices.findByCommunityIdAndUnitId(cid, unitId, pageable);
        if (status != null && !status.isEmpty()) return invoices.findByCommunityIdAndStatusIn(cid, status, pageable);
        return invoices.findByCommunityId(cid, pageable);
    }

    @GetMapping("/invoices/{id}")
    public Invoice get(@PathVariable Long id) {
        return find(id);
    }

    @PostMapping("/invoices")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Invoice create(@Valid @RequestBody NewCharge req) {
        CurrentUser.requireAdmin();
        units.findByIdAndCommunityId(req.unitId(), CurrentUser.communityId()).orElseThrow(() -> ApiException.notFound("Unit"));
        return billing.charge(CurrentUser.communityId(), req.unitId(), req.leaseId(), req.description(),
                req.category() == null ? "OTHER" : req.category(), req.amountCents(), req.dueDate(), "MANUAL", null);
    }

    @PostMapping("/invoices/bulk")
    @Transactional
    public Map<String, Integer> bulk(@Valid @RequestBody BulkCharge req) {
        CurrentUser.requireAdmin();
        Long cid = CurrentUser.communityId();
        var targets = units.findAllByCommunityId(cid).stream()
                .filter(u -> req.unitIds() == null || req.unitIds().isEmpty() || req.unitIds().contains(u.getId()))
                .toList();
        for (var u : targets) {
            billing.charge(cid, u.getId(), null, req.description(), req.category() == null ? "SPECIAL_ASSESSMENT" : req.category(),
                    req.amountCents(), req.dueDate(), "BULK", null);
        }
        return Map.of("created", targets.size());
    }

    @PostMapping("/invoices/{id}/void")
    @Transactional
    public Invoice voidInvoice(@PathVariable Long id) {
        CurrentUser.requireAdmin();
        Invoice inv = find(id);
        if (inv.getPaidCents() > 0) throw ApiException.badRequest("Invoice has payments; refund them first");
        inv.setStatus("VOID");
        return inv;
    }

    /** Office records a check, cash, money order or bank transfer. */
    @PostMapping("/invoices/{id}/payments")
    @Transactional
    public Payment recordPayment(@PathVariable Long id, @Valid @RequestBody ManualPayment req) {
        CurrentUser.requireAdmin();
        Invoice inv = find(id);
        return billing.applyPayment(inv, Math.min(req.amountCents(), inv.balanceCents()), req.method(), req.reference(),
                CurrentUser.id(), null);
    }

    @GetMapping("/payments")
    public List<Payment> myPayments(@RequestParam(required = false) Long unitId) {
        Long unit = CurrentUser.isStaff() && unitId != null ? unitId : CurrentUser.get().unitId();
        if (unit == null) return List.of();
        return payments.findByCommunityIdAndUnitIdOrderByIdDesc(CurrentUser.communityId(), unit);
    }

    @GetMapping("/billing/balance")
    public Map<String, Object> balance(@RequestParam(required = false) Long unitId) {
        Long unit = CurrentUser.isStaff() && unitId != null ? unitId : CurrentUser.get().unitId();
        long bal = unit == null ? 0 : invoices.unitBalance(CurrentUser.communityId(), unit);
        return Map.of("unitId", unit == null ? 0 : unit, "balanceCents", bal);
    }

    // ------------------------------------------------------------ Stripe online payments (card + ACH)

    /** Starts a Stripe Checkout page for the invoice; the app opens the returned URL. */
    @PostMapping("/invoices/{id}/checkout")
    public Map<String, String> checkout(@PathVariable Long id) throws Exception {
        if (Stripe.apiKey == null || Stripe.apiKey.isBlank()) {
            throw ApiException.badRequest("Online payments are not configured yet. Add STRIPE_SECRET_KEY.");
        }
        Invoice inv = find(id);
        if (!CurrentUser.isStaff() && !inv.getUnitId().equals(CurrentUser.get().unitId())) throw ApiException.forbidden();
        long due = inv.balanceCents();
        if (due <= 0) throw ApiException.badRequest("Nothing to pay");
        SessionCreateParams params = SessionCreateParams.builder()
                .setMode(SessionCreateParams.Mode.PAYMENT)
                .addPaymentMethodType(SessionCreateParams.PaymentMethodType.CARD)
                .addPaymentMethodType(SessionCreateParams.PaymentMethodType.US_BANK_ACCOUNT)
                .setCustomerEmail(CurrentUser.get().email())
                .setSuccessUrl(props.publicUrl() + "/#/billing?paid=" + inv.getId())
                .setCancelUrl(props.publicUrl() + "/#/billing")
                .putMetadata("invoiceId", String.valueOf(inv.getId()))
                .putMetadata("communityId", String.valueOf(inv.getCommunityId()))
                .addLineItem(SessionCreateParams.LineItem.builder()
                        .setQuantity(1L)
                        .setPriceData(SessionCreateParams.LineItem.PriceData.builder()
                                .setCurrency(props.stripe().currency())
                                .setUnitAmount(due)
                                .setProductData(SessionCreateParams.LineItem.PriceData.ProductData.builder()
                                        .setName(inv.getNumber() + " – " + inv.getDescription()).build())
                                .build())
                        .build())
                .build();
        Session session = Session.create(params);
        return Map.of("url", session.getUrl(), "sessionId", session.getId());
    }

    /** Stripe calls this when a payment completes (configure the endpoint in the Stripe dashboard). */
    @PostMapping("/payments/stripe/webhook")
    @Transactional
    public ResponseEntity<String> stripeWebhook(@RequestBody String payload,
                                                @RequestHeader("Stripe-Signature") String signature) {
        Event event;
        try {
            event = Webhook.constructEvent(payload, signature, props.stripe().webhookSecret());
        } catch (SignatureVerificationException e) {
            return ResponseEntity.badRequest().body("bad signature");
        }
        if ("checkout.session.completed".equals(event.getType())
                || "checkout.session.async_payment_succeeded".equals(event.getType())) {
            Session s = (Session) event.getDataObjectDeserializer().getObject().orElse(null);
            if (s != null && "paid".equals(s.getPaymentStatus()) && payments.findByStripeSessionId(s.getId()).isEmpty()) {
                Long invoiceId = Long.valueOf(s.getMetadata().get("invoiceId"));
                invoices.findById(invoiceId).ifPresent(inv -> billing.applyPayment(inv, s.getAmountTotal(),
                        "CARD", s.getPaymentIntent(), null, s.getId()));
                log.info("Stripe payment recorded for invoice {}", invoiceId);
            }
        }
        return ResponseEntity.ok("ok");
    }

    private Invoice find(Long id) {
        Invoice inv = invoices.findByIdAndCommunityId(id, CurrentUser.communityId())
                .orElseThrow(() -> ApiException.notFound("Invoice"));
        if (!CurrentUser.isStaff() && !inv.getUnitId().equals(CurrentUser.get().unitId())) throw ApiException.forbidden();
        return inv;
    }
}
