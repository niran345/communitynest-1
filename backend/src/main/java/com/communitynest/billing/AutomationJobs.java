package com.communitynest.billing;

import com.communitynest.auth.Role;
import com.communitynest.community.CommunityRepo;
import com.communitynest.leasing.Lease;
import com.communitynest.leasing.LeaseRepository;
import com.communitynest.notify.NotificationService;
import com.communitynest.vehicles.ParkingPermitRepository;
import com.communitynest.visitors.VisitorPassRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;

/**
 * Background automation (runs inside the API):
 *  - 05:00  recurring charges -> invoices (rent, dues, parking spaces...)
 *  - 05:30  overdue status + late fees after the grace period
 *  - 09:00  payment reminders (3 days before due, then weekly while overdue)
 *  - 08:00  lease renewal reminders and auto-renewals
 *  - hourly expire visitor passes and parking permits
 * When running several API instances, enable the jobs on one instance only (APP_JOBS_ENABLED=true) — see docs.
 */
@Component
@org.springframework.boot.autoconfigure.condition.ConditionalOnProperty(name = "app.jobs-enabled", havingValue = "true", matchIfMissing = true)
public class AutomationJobs {

    private static final Logger log = LoggerFactory.getLogger(AutomationJobs.class);

    private final RecurringChargeRepository recurring;
    private final InvoiceRepository invoices;
    private final BillingService billing;
    private final LeaseRepository leases;
    private final CommunityRepo communities;
    private final NotificationService notify;
    private final VisitorPassRepository passes;
    private final ParkingPermitRepository permits;

    public AutomationJobs(RecurringChargeRepository recurring, InvoiceRepository invoices, BillingService billing,
                          LeaseRepository leases, CommunityRepo communities, NotificationService notify,
                          VisitorPassRepository passes, ParkingPermitRepository permits) {
        this.recurring = recurring;
        this.invoices = invoices;
        this.billing = billing;
        this.leases = leases;
        this.communities = communities;
        this.notify = notify;
        this.passes = passes;
        this.permits = permits;
    }

    @Scheduled(cron = "0 0 5 * * *")
    @Transactional
    public void runRecurringCharges() {
        LocalDate today = LocalDate.now();
        int created = 0;
        for (RecurringCharge rc : recurring.findByActiveTrueAndNextRunDateLessThanEqual(today)) {
            if (rc.getEndDate() != null && rc.getNextRunDate().isAfter(rc.getEndDate())) {
                rc.setActive(false);
                continue;
            }
            LocalDate due = rc.getNextRunDate().plusDays(rc.getDueInDays());
            if (!invoices.existsBySourceTypeAndSourceIdAndDueDate("RECURRING", rc.getId(), due)) {
                billing.charge(rc.getCommunityId(), rc.getUnitId(), rc.getLeaseId(), rc.getDescription(), rc.getCategory(),
                        rc.getAmountCents(), due, "RECURRING", rc.getId());
                created++;
            }
            rc.setNextRunDate(switch (rc.getFrequency()) {
                case "QUARTERLY" -> rc.getNextRunDate().plusMonths(3);
                case "ANNUAL" -> rc.getNextRunDate().plusYears(1);
                default -> rc.getNextRunDate().plusMonths(1);
            });
        }
        log.info("Recurring charges: {} invoices created", created);
    }

    @Scheduled(cron = "0 30 5 * * *")
    @Transactional
    public void markOverdueAndLateFees() {
        LocalDate today = LocalDate.now();
        for (Invoice inv : invoices.findByStatusInAndDueDateBefore(List.of("OPEN", "PARTIAL", "OVERDUE"), today)) {
            inv.setStatus("OVERDUE");
            if (inv.isLateFeeApplied() || "LATE_FEE".equals(inv.getCategory()) || "FINE".equals(inv.getCategory())) continue;
            long feeCents;
            int grace;
            Lease lease = inv.getLeaseId() == null ? null : leases.findById(inv.getLeaseId()).orElse(null);
            if (lease != null) {
                feeCents = lease.getLateFeeCents();
                grace = lease.getGraceDays();
            } else {
                feeCents = 2500;
                grace = 15;
            }
            if (feeCents > 0 && ChronoUnit.DAYS.between(inv.getDueDate(), today) > grace) {
                billing.charge(inv.getCommunityId(), inv.getUnitId(), inv.getLeaseId(),
                        "Late fee for " + inv.getNumber(), "LATE_FEE", feeCents, today.plusDays(10), "LATE_FEE", inv.getId());
                inv.setLateFeeApplied(true);
            }
        }
    }

    @Scheduled(cron = "0 0 9 * * *")
    @Transactional
    public void paymentReminders() {
        LocalDate today = LocalDate.now();
        Instant weekAgo = Instant.now().minus(7, ChronoUnit.DAYS);
        for (Invoice inv : invoices.findByStatusInAndDueDateBefore(List.of("OPEN", "PARTIAL", "OVERDUE"), today.plusDays(4))) {
            boolean dueSoon = inv.getDueDate().equals(today.plusDays(3));
            boolean overdueWeekly = "OVERDUE".equals(inv.getStatus())
                    && (inv.getLastReminderAt() == null || inv.getLastReminderAt().isBefore(weekAgo));
            if (!dueSoon && !overdueWeekly) continue;
            String title = dueSoon ? "Payment due in 3 days" : "Payment overdue";
            notify.toUnit(inv.getCommunityId(), inv.getUnitId(), title,
                    inv.getDescription() + " · " + BillingService.money(inv.balanceCents()) + " due " + inv.getDueDate()
                            + ". Pay online in the app.", "billing");
            inv.setReminderCount(inv.getReminderCount() + 1);
            inv.setLastReminderAt(Instant.now());
        }
    }

    @Scheduled(cron = "0 0 8 * * *")
    @Transactional
    public void leaseRenewals() {
        LocalDate today = LocalDate.now();
        for (Lease l : leases.findAll()) {
            if (!"ACTIVE".equals(l.getStatus()) || l.getEndDate() == null) continue;
            long daysLeft = ChronoUnit.DAYS.between(today, l.getEndDate());
            if (!l.isRenewalReminderSent() && daysLeft <= l.getRenewalNoticeDays() && daysLeft >= 0) {
                notify.toRoles(l.getCommunityId(), List.of(Role.ADMIN, Role.MANAGER), "Lease ending in " + daysLeft + " days",
                        "Unit lease #" + l.getId() + " (" + l.getTenantNames() + ") ends " + l.getEndDate()
                                + (l.isAutoRenew() ? " and will auto-renew." : ". Offer a renewal?"), "leases");
                notify.toUser(l.getCommunityId(), l.getTenantUserId(), "Your lease ends " + l.getEndDate(),
                        l.isAutoRenew() ? "It will renew automatically. Contact the office with any questions."
                                : "Please contact the office about renewing.", "leases");
                l.setRenewalReminderSent(true);
            }
            if (daysLeft < 0) {
                if (l.isAutoRenew()) {
                    l.setStartDate(l.getEndDate().plusDays(1));
                    l.setEndDate(l.getEndDate().plusMonths(l.getRenewalTermMonths()));
                    l.setRentCents(l.getRentCents() + l.getRentCents() * l.getRenewalIncreaseBps() / 10_000);
                    l.setRenewalReminderSent(false);
                } else {
                    l.setStatus("ENDED");
                }
            }
        }
    }

    @Scheduled(cron = "0 5 * * * *")
    @Transactional
    public void expirePassesAndPermits() {
        LocalDateTime now = LocalDateTime.now();
        int p = passes.expireOld(now);
        int t = permits.expireOld(now);
        if (p + t > 0) log.info("Expired {} visitor passes and {} parking permits", p, t);
    }
}
