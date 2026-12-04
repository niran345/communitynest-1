package com.communitynest.leasing;

import com.communitynest.auth.CurrentUser;
import com.communitynest.billing.RecurringCharge;
import com.communitynest.billing.RecurringChargeRepository;
import com.communitynest.common.ApiException;
import com.communitynest.integrations.WebhookService;
import com.communitynest.notify.NotificationService;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * Lease lifecycle: activate (creates the monthly rent charge), renew, give notice, request e-signature,
 * standard move-in / move-out checklists and tenant-screening requests.
 */
@RestController
@RequestMapping("/api")
public class LeasingActionsController {

    public record Renewal(int months, Long newRentCents) {}

    private static final String MOVE_IN_ITEMS = """
            [{"label":"Lease signed by all adults","done":false,"note":""},
             {"label":"Security deposit received","done":false,"note":""},
             {"label":"First month's rent received","done":false,"note":""},
             {"label":"Renter's insurance certificate on file","done":false,"note":""},
             {"label":"Move-in inspection completed with photos","done":false,"note":""},
             {"label":"Keys / fobs / garage remotes handed over","done":false,"note":""},
             {"label":"Mailbox key handed over","done":false,"note":""},
             {"label":"Meter readings recorded (electric, gas, water)","done":false,"note":""},
             {"label":"Vehicles registered and parking permits issued","done":false,"note":""},
             {"label":"Utilities transferred to tenant","done":false,"note":""},
             {"label":"Community rules and pool / amenity access explained","done":false,"note":""},
             {"label":"Resident app account created","done":false,"note":""}]""";

    private static final String MOVE_OUT_ITEMS = """
            [{"label":"Written notice received","done":false,"note":""},
             {"label":"Forwarding address collected","done":false,"note":""},
             {"label":"Move-out inspection completed with photos","done":false,"note":""},
             {"label":"All keys / fobs / remotes returned","done":false,"note":""},
             {"label":"Meter readings recorded","done":false,"note":""},
             {"label":"Vehicles and parking permits deactivated","done":false,"note":""},
             {"label":"Unit cleaned, trash removed","done":false,"note":""},
             {"label":"Damages documented and costed","done":false,"note":""},
             {"label":"Final balance calculated","done":false,"note":""},
             {"label":"Deposit itemization sent (state deadline!)","done":false,"note":""}]""";

    private final LeaseRepository leases;
    private final MoveChecklistRepository checklists;
    private final RentalApplicationRepository applications;
    private final RecurringChargeRepository recurring;
    private final NotificationService notify;
    private final WebhookService webhooks;

    public LeasingActionsController(LeaseRepository leases, MoveChecklistRepository checklists,
                                    RentalApplicationRepository applications, RecurringChargeRepository recurring,
                                    NotificationService notify, WebhookService webhooks) {
        this.leases = leases;
        this.checklists = checklists;
        this.applications = applications;
        this.recurring = recurring;
        this.notify = notify;
        this.webhooks = webhooks;
    }

    /** Activates a lease: sets up monthly rent billing and a move-in checklist. */
    @PostMapping("/leases/{id}/activate")
    @Transactional
    public Map<String, Object> activate(@PathVariable Long id) {
        CurrentUser.requireAdmin();
        Lease l = find(id);
        l.setStatus("ACTIVE");
        RecurringCharge rc = new RecurringCharge();
        rc.setCommunityId(l.getCommunityId());
        rc.setUnitId(l.getUnitId());
        rc.setLeaseId(l.getId());
        rc.setDescription("Rent");
        rc.setCategory("RENT");
        rc.setAmountCents(l.getRentCents());
        LocalDate first = l.getStartDate().withDayOfMonth(Math.min(28, Math.max(1, l.getRentDueDay())));
        if (first.isBefore(l.getStartDate())) first = first.plusMonths(1);
        rc.setNextRunDate(first.minusDays(10));
        rc.setDueInDays(10);
        rc.setEndDate(l.getEndDate());
        recurring.save(rc);
        MoveChecklist c = newChecklist(l, "MOVE_IN", l.getStartDate());
        return Map.of("lease", l, "recurringCharge", rc, "checklist", c);
    }

    @PostMapping("/leases/{id}/renew")
    @Transactional
    public Lease renew(@PathVariable Long id, @RequestBody Renewal req) {
        CurrentUser.requireAdmin();
        Lease old = find(id);
        if (old.getEndDate() == null) throw ApiException.badRequest("Month-to-month leases don't need renewal");
        old.setStatus("RENEWED");
        Lease n = new Lease();
        n.setCommunityId(old.getCommunityId());
        n.setUnitId(old.getUnitId());
        n.setTenantUserId(old.getTenantUserId());
        n.setTenantNames(old.getTenantNames());
        n.setStartDate(old.getEndDate().plusDays(1));
        n.setEndDate(old.getEndDate().plusMonths(req.months() <= 0 ? 12 : req.months()));
        n.setRentCents(req.newRentCents() != null ? req.newRentCents() : old.getRentCents());
        n.setDepositCents(old.getDepositCents());
        n.setRentDueDay(old.getRentDueDay());
        n.setLateFeeCents(old.getLateFeeCents());
        n.setGraceDays(old.getGraceDays());
        n.setTerms(old.getTerms());
        n.setStatus("DRAFT");
        leases.save(n);
        recurring.findAllByCommunityId(old.getCommunityId()).stream()
                .filter(r -> old.getId().equals(r.getLeaseId()) && r.isActive())
                .forEach(r -> {
                    r.setLeaseId(n.getId());
                    r.setAmountCents(n.getRentCents());
                    r.setEndDate(n.getEndDate());
                });
        notify.toUser(n.getCommunityId(), n.getTenantUserId(), "Lease renewal ready",
                "New term " + n.getStartDate() + " to " + n.getEndDate() + ". Please review and sign.", "leases");
        webhooks.publish(n.getCommunityId(), "lease.renewed", Map.of("oldLeaseId", old.getId(), "newLeaseId", n.getId()));
        return n;
    }

    @PostMapping("/leases/{id}/notice")
    @Transactional
    public Map<String, Object> giveNotice(@PathVariable Long id, @RequestParam LocalDate moveOutDate) {
        Lease l = find(id);
        if (!CurrentUser.isAdmin() && !CurrentUser.id().equals(l.getTenantUserId())) throw ApiException.forbidden();
        l.setStatus("NOTICE_GIVEN");
        l.setEndDate(moveOutDate);
        l.setAutoRenew(false);
        MoveChecklist c = newChecklist(l, "MOVE_OUT", moveOutDate);
        notify.toRoles(l.getCommunityId(), List.of(com.communitynest.auth.Role.MANAGER, com.communitynest.auth.Role.ADMIN),
                "Notice to vacate", (l.getTenantNames() == null ? "Tenant" : l.getTenantNames()) + " moving out " + moveOutDate, "leases");
        return Map.of("lease", l, "checklist", c);
    }

    /**
     * Sends the lease for e-signature. Fires "lease.signature_requested" with the document link so a
     * DocuSign / Dropbox Sign / PandaDoc integration (or Zapier) can create the envelope; that tool then
     * calls POST /api/integrations/esign/callback to mark it signed.
     */
    @PostMapping("/leases/{id}/send-for-signature")
    @Transactional
    public Lease sendForSignature(@PathVariable Long id) {
        CurrentUser.requireAdmin();
        Lease l = find(id);
        if (l.getDocumentKey() == null) throw ApiException.badRequest("Upload the lease PDF first");
        l.setSignatureStatus("SENT");
        webhooks.publish(l.getCommunityId(), "lease.signature_requested", Map.of("leaseId", l.getId(),
                "documentKey", l.getDocumentKey(), "tenantNames", String.valueOf(l.getTenantNames())));
        notify.toUser(l.getCommunityId(), l.getTenantUserId(), "Lease ready to sign",
                "Check your email for the signing link.", "leases");
        return l;
    }

    /**
     * Records a screening request. Connect your screening provider (TransUnion SmartMove, RentPrep,
     * Experian Connect...) through the "application.screening_requested" webhook; it reports back via
     * PUT /api/applications/{id} with screeningStatus=COMPLETED and the score/report.
     */
    @PostMapping("/applications/{id}/screen")
    @Transactional
    public RentalApplication screen(@PathVariable Long id, @RequestParam(defaultValue = "SmartMove") String provider) {
        CurrentUser.requireAdmin();
        RentalApplication a = applications.findByIdAndCommunityId(id, CurrentUser.communityId())
                .orElseThrow(() -> ApiException.notFound("Application"));
        if (!a.isScreeningConsent()) throw ApiException.badRequest("Applicant has not given screening consent");
        a.setScreeningStatus("REQUESTED");
        a.setScreeningProvider(provider);
        webhooks.publish(a.getCommunityId(), "application.screening_requested", Map.of("applicationId", a.getId(),
                "applicant", a.getApplicantName(), "email", a.getEmail(), "provider", provider));
        return a;
    }

    @PostMapping("/applications/{id}/decision")
    @Transactional
    public RentalApplication decide(@PathVariable Long id, @RequestParam String decision,
                                    @RequestParam(required = false) String notes) {
        CurrentUser.requireAdmin();
        RentalApplication a = applications.findByIdAndCommunityId(id, CurrentUser.communityId())
                .orElseThrow(() -> ApiException.notFound("Application"));
        if (!List.of("APPROVED", "DECLINED", "WAITLIST", "PENDING").contains(decision)) throw ApiException.badRequest("Bad decision");
        a.setDecision(decision);
        a.setDecisionNotes(notes);
        notify.toUser(a.getCommunityId(), a.getOwnerUserId(), "Application update",
                "Your rental application status: " + decision.toLowerCase(), "applications");
        return a;
    }

    private MoveChecklist newChecklist(Lease l, String type, LocalDate date) {
        MoveChecklist c = new MoveChecklist();
        c.setCommunityId(l.getCommunityId());
        c.setUnitId(l.getUnitId());
        c.setLeaseId(l.getId());
        c.setType(type);
        c.setScheduledDate(date);
        c.setItemsJson("MOVE_IN".equals(type) ? MOVE_IN_ITEMS : MOVE_OUT_ITEMS);
        return checklists.save(c);
    }

    private Lease find(Long id) {
        return leases.findByIdAndCommunityId(id, CurrentUser.communityId()).orElseThrow(() -> ApiException.notFound("Lease"));
    }
}
