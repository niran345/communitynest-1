package com.communitynest.billing;

import com.communitynest.common.ApiException;
import com.communitynest.integrations.WebhookService;
import com.communitynest.notify.NotificationService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.Year;
import java.util.Map;

@Service
public class BillingService {

    private final InvoiceRepository invoices;
    private final PaymentRepository payments;
    private final NotificationService notify;
    private final WebhookService webhooks;

    public BillingService(InvoiceRepository invoices, PaymentRepository payments, NotificationService notify,
                          WebhookService webhooks) {
        this.invoices = invoices;
        this.payments = payments;
        this.notify = notify;
        this.webhooks = webhooks;
    }

    /** Creates an invoice for a unit and tells the household. */
    @Transactional
    public Invoice charge(Long communityId, Long unitId, Long leaseId, String description, String category,
                          long amountCents, LocalDate dueDate, String sourceType, Long sourceId) {
        if (amountCents <= 0) throw ApiException.badRequest("Amount must be positive");
        Invoice inv = new Invoice();
        inv.setCommunityId(communityId);
        inv.setUnitId(unitId);
        inv.setLeaseId(leaseId);
        inv.setDescription(description);
        inv.setCategory(category);
        inv.setAmountCents(amountCents);
        inv.setDueDate(dueDate);
        inv.setSourceType(sourceType);
        inv.setSourceId(sourceId);
        invoices.save(inv);
        inv.setNumber("INV-" + Year.now().getValue() + "-" + String.format("%06d", inv.getId()));
        notify.toUnit(communityId, unitId, "New charge: " + money(amountCents),
                description + " · due " + dueDate, "billing");
        webhooks.publish(communityId, "invoice.created", Map.of("id", inv.getId(), "unitId", unitId,
                "amountCents", amountCents, "category", category));
        return inv;
    }

    /** Applies money to an invoice (online, check, cash...). */
    @Transactional
    public Payment applyPayment(Invoice inv, long amountCents, String method, String reference,
                                Long recordedBy, String stripeSessionId) {
        if (amountCents <= 0) throw ApiException.badRequest("Amount must be positive");
        if ("VOID".equals(inv.getStatus()) || "PAID".equals(inv.getStatus())) {
            throw ApiException.badRequest("Invoice is already " + inv.getStatus().toLowerCase());
        }
        Payment p = new Payment();
        p.setCommunityId(inv.getCommunityId());
        p.setInvoiceId(inv.getId());
        p.setUnitId(inv.getUnitId());
        p.setAmountCents(amountCents);
        p.setMethod(method);
        p.setReference(reference);
        p.setPaidAt(Instant.now());
        p.setStatus("SUCCEEDED");
        p.setRecordedByUserId(recordedBy);
        p.setStripeSessionId(stripeSessionId);
        payments.save(p);
        inv.setPaidCents(inv.getPaidCents() + amountCents);
        inv.setStatus(inv.getPaidCents() >= inv.getAmountCents() ? "PAID" : "PARTIAL");
        invoices.save(inv);
        notify.toUnit(inv.getCommunityId(), inv.getUnitId(), "Payment received: " + money(amountCents),
                "Thank you! " + inv.getDescription() + (inv.getStatus().equals("PAID") ? " is paid in full." : ""), "billing");
        webhooks.publish(inv.getCommunityId(), "payment.received", Map.of("invoiceId", inv.getId(),
                "amountCents", amountCents, "method", method));
        return p;
    }

    public static String money(long cents) {
        return String.format("$%,.2f", cents / 100.0);
    }
}
