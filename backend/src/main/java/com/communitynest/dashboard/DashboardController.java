package com.communitynest.dashboard;

import com.communitynest.amenities.AmenityBookingRepository;
import com.communitynest.announcements.AnnouncementRepository;
import com.communitynest.auth.CurrentUser;
import com.communitynest.auth.UserRepository;
import com.communitynest.billing.InvoiceRepository;
import com.communitynest.billing.PaymentRepository;
import com.communitynest.community.UnitRepository;
import com.communitynest.events.CommunityEventRepository;
import com.communitynest.leasing.LeaseRepository;
import com.communitynest.maintenance.MaintenanceRequestRepository;
import com.communitynest.stay.ReservationRepository;
import com.communitynest.vehicles.ParkingPermitRepository;
import com.communitynest.vehicles.ParkingViolationRepository;
import com.communitynest.vehicles.VehicleRepository;
import com.communitynest.visitors.GateLogRepository;
import com.communitynest.visitors.VisitorPassRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.*;
import java.util.*;

/** Home-screen numbers: the management view for staff, the household view for residents. */
@RestController
@RequestMapping("/api/dashboard")
@Transactional(readOnly = true)
public class DashboardController {

    private final UnitRepository units;
    private final UserRepository users;
    private final InvoiceRepository invoices;
    private final PaymentRepository payments;
    private final MaintenanceRequestRepository requests;
    private final VisitorPassRepository passes;
    private final GateLogRepository gate;
    private final VehicleRepository vehicles;
    private final ParkingPermitRepository permits;
    private final ParkingViolationRepository violations;
    private final AmenityBookingRepository bookings;
    private final AnnouncementRepository announcements;
    private final CommunityEventRepository events;
    private final LeaseRepository leases;
    private final ReservationRepository reservations;

    public DashboardController(UnitRepository units, UserRepository users, InvoiceRepository invoices,
                               PaymentRepository payments, MaintenanceRequestRepository requests,
                               VisitorPassRepository passes, GateLogRepository gate, VehicleRepository vehicles,
                               ParkingPermitRepository permits, ParkingViolationRepository violations,
                               AmenityBookingRepository bookings, AnnouncementRepository announcements,
                               CommunityEventRepository events, LeaseRepository leases,
                               ReservationRepository reservations) {
        this.units = units;
        this.users = users;
        this.invoices = invoices;
        this.payments = payments;
        this.requests = requests;
        this.passes = passes;
        this.gate = gate;
        this.vehicles = vehicles;
        this.permits = permits;
        this.violations = violations;
        this.bookings = bookings;
        this.announcements = announcements;
        this.events = events;
        this.leases = leases;
        this.reservations = reservations;
    }

    @GetMapping
    public Map<String, Object> dashboard() {
        Long cid = CurrentUser.communityId();
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("announcements", announcements.findByCommunityId(cid, PageRequest.of(0, 5, Sort.by(Sort.Direction.DESC, "pinned", "id"))).getContent());
        d.put("upcomingEvents", events.findTop5ByCommunityIdAndStartsAtAfterOrderByStartsAtAsc(cid, LocalDateTime.now()));
        if (CurrentUser.isStaff()) staffView(cid, d);
        else residentView(cid, d);
        return d;
    }

    private void staffView(Long cid, Map<String, Object> d) {
        Instant monthStart = LocalDate.now().withDayOfMonth(1).atStartOfDay(ZoneId.systemDefault()).toInstant();
        Instant todayStart = LocalDate.now().atStartOfDay(ZoneId.systemDefault()).toInstant();
        List<String> closed = List.of("RESOLVED", "CLOSED");
        d.put("role", "staff");
        d.put("units", units.countByCommunityId(cid));
        d.put("residents", users.countByCommunityId(cid));
        d.put("activeLeases", leases.countByCommunityIdAndStatus(cid, "ACTIVE"));
        d.put("outstandingCents", invoices.outstanding(cid));
        d.put("overdueCents", invoices.overdue(cid));
        d.put("collectedThisMonthCents", payments.collectedSince(cid, monthStart));
        d.put("openRequests", requests.countByCommunityIdAndStatusNotIn(cid, closed));
        d.put("emergencyRequests", requests.countByCommunityIdAndPriorityAndStatusNotIn(cid, "EMERGENCY", closed));
        Map<String, Long> byCat = new TreeMap<>();
        for (Object[] row : requests.openByCategory(cid)) byCat.put(String.valueOf(row[0]), ((Number) row[1]).longValue());
        d.put("requestsByCategory", byCat);
        d.put("visitorsToday", gate.countByCommunityIdAndDirectionAndCreatedAtAfter(cid, "IN", todayStart));
        d.put("registeredVehicles", vehicles.countByCommunityId(cid));
        d.put("activeVisitorPermits", permits.countByCommunityIdAndStatus(cid, "ACTIVE"));
        d.put("openViolations", violations.countByCommunityIdAndStatus(cid, "OPEN"));
        d.put("guestsInHouse", reservations.countByCommunityIdAndStatus(cid, "CHECKED_IN"));
        d.put("recentRequests", requests.findByCommunityId(cid, PageRequest.of(0, 6, Sort.by(Sort.Direction.DESC, "id"))).getContent());
        // last 6 months of collections for the chart
        List<Map<String, Object>> trend = new ArrayList<>();
        for (int i = 5; i >= 0; i--) {
            YearMonth ym = YearMonth.now().minusMonths(i);
            Instant from = ym.atDay(1).atStartOfDay(ZoneId.systemDefault()).toInstant();
            Instant to = ym.plusMonths(1).atDay(1).atStartOfDay(ZoneId.systemDefault()).toInstant();
            long sum = payments.findByCommunityIdAndPaidAtBetween(cid, from, to).stream()
                    .filter(p -> "SUCCEEDED".equals(p.getStatus())).mapToLong(p -> p.getAmountCents()).sum();
            trend.add(Map.of("month", ym.toString(), "collectedCents", sum));
        }
        d.put("collectionsTrend", trend);
    }

    private void residentView(Long cid, Map<String, Object> d) {
        Long unit = CurrentUser.get().unitId();
        Long me = CurrentUser.id();
        d.put("role", "resident");
        d.put("balanceCents", unit == null ? 0L : invoices.unitBalance(cid, unit));
        d.put("myOpenRequests", requests.findByCommunityIdAndOwnerUserIdAndStatusNotIn(cid, me, List.of("RESOLVED", "CLOSED")));
        d.put("myActivePasses", passes.findTop5ByCommunityIdAndOwnerUserIdAndStatusOrderByValidFromAsc(cid, me, "ACTIVE"));
        d.put("myUpcomingBookings", bookings.findTop5ByCommunityIdAndOwnerUserIdAndStartsAtAfterAndStatusNotOrderByStartsAtAsc(
                cid, me, LocalDateTime.now(), "CANCELLED"));
        d.put("myVehicles", unit == null ? List.of() : vehicles.findByCommunityIdAndUnitId(cid, unit));
    }
}
