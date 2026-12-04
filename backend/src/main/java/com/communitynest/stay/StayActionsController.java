package com.communitynest.stay;

import com.communitynest.auth.CurrentUser;
import com.communitynest.billing.BillingService;
import com.communitynest.common.ApiException;
import com.communitynest.community.Unit;
import com.communitynest.community.UnitRepository;
import com.communitynest.integrations.WebhookService;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

/** Short-stay front desk: availability grid, check-in / check-out, housekeeping turnover, occupancy. */
@RestController
@RequestMapping("/api/stay")
public class StayActionsController {

    private static final List<String> LIVE = List.of("INQUIRY", "BOOKED", "CHECKED_IN");

    private final ReservationRepository reservations;
    private final HousekeepingTaskRepository housekeeping;
    private final UnitRepository units;
    private final BillingService billing;
    private final WebhookService webhooks;

    public StayActionsController(ReservationRepository reservations, HousekeepingTaskRepository housekeeping,
                                 UnitRepository units, BillingService billing, WebhookService webhooks) {
        this.reservations = reservations;
        this.housekeeping = housekeeping;
        this.units = units;
        this.billing = billing;
        this.webhooks = webhooks;
    }

    /** Availability grid: every short-stay unit with its reservations between from and to. */
    @GetMapping("/availability")
    @Transactional(readOnly = true)
    public List<Map<String, Object>> availability(@RequestParam LocalDate from, @RequestParam LocalDate to) {
        CurrentUser.requireStaff();
        Long cid = CurrentUser.communityId();
        List<Reservation> all = reservations.findAllByCommunityId(cid).stream()
                .filter(r -> LIVE.contains(r.getStatus()) || "CHECKED_OUT".equals(r.getStatus()))
                .filter(r -> r.getCheckIn().isBefore(to.plusDays(1)) && r.getCheckOut().isAfter(from))
                .toList();
        List<Map<String, Object>> rows = new ArrayList<>();
        for (Unit u : units.findAllByCommunityId(cid)) {
            if (!u.isShortStay()) continue;
            List<Reservation> mine = all.stream().filter(r -> r.getUnitId().equals(u.getId())).toList();
            long nights = to.toEpochDay() - from.toEpochDay() + 1;
            long booked = 0;
            for (Reservation r : mine) {
                LocalDate s = r.getCheckIn().isBefore(from) ? from : r.getCheckIn();
                LocalDate e = r.getCheckOut().isAfter(to.plusDays(1)) ? to.plusDays(1) : r.getCheckOut();
                booked += Math.max(0, e.toEpochDay() - s.toEpochDay());
            }
            rows.add(Map.of("unit", u, "reservations", mine,
                    "occupancyPercent", nights <= 0 ? 0 : Math.round(booked * 1000.0 / nights) / 10.0));
        }
        return rows;
    }

    @PostMapping("/reservations/{id}/check-in")
    @Transactional
    public Reservation checkIn(@PathVariable Long id) {
        Reservation r = find(id);
        if (!"BOOKED".equals(r.getStatus())) throw ApiException.badRequest("Reservation is " + r.getStatus());
        r.setStatus("CHECKED_IN");
        r.setCheckedInAt(Instant.now());
        webhooks.publish(r.getCommunityId(), "reservation.checked_in", Map.of("id", r.getId(), "unitId", r.getUnitId(),
                "accessCode", String.valueOf(r.getAccessCode()), "checkOut", r.getCheckOut().toString()));
        return r;
    }

    /** Check-out: closes the stay, schedules a housekeeping turnover, bills a hosting resident if any. */
    @PostMapping("/reservations/{id}/check-out")
    @Transactional
    public Map<String, Object> checkOut(@PathVariable Long id) {
        Reservation r = find(id);
        if (!"CHECKED_IN".equals(r.getStatus())) throw ApiException.badRequest("Guest is not checked in");
        r.setStatus("CHECKED_OUT");
        r.setCheckedOutAt(Instant.now());
        HousekeepingTask t = new HousekeepingTask();
        t.setCommunityId(r.getCommunityId());
        t.setUnitId(r.getUnitId());
        t.setReservationId(r.getId());
        t.setDate(LocalDate.now());
        t.setType("TURNOVER");
        t.setChecklistJson("""
                [{"label":"Strip beds and replace linens","done":false},{"label":"Clean bathrooms","done":false},
                 {"label":"Clean kitchen and run dishwasher","done":false},{"label":"Vacuum / mop floors","done":false},
                 {"label":"Empty trash","done":false},{"label":"Restock toiletries, coffee, paper goods","done":false},
                 {"label":"Check for damage or lost items","done":false},{"label":"Reset thermostat and lock up","done":false}]""");
        housekeeping.save(t);
        long due = r.getTotalCents() - r.getPaidCents();
        if (r.getHostUnitId() != null && due > 0) {
            billing.charge(r.getCommunityId(), r.getHostUnitId(), null,
                    "Guest stay " + r.getCheckIn() + " – " + r.getCheckOut() + " (" + r.getGuestName() + ")",
                    "SHORT_STAY", due, LocalDate.now().plusDays(10), "RESERVATION", r.getId());
            r.setPaidCents(r.getTotalCents());
        }
        webhooks.publish(r.getCommunityId(), "reservation.checked_out", Map.of("id", r.getId(), "unitId", r.getUnitId()));
        return Map.of("reservation", r, "housekeepingTask", t);
    }

    @PostMapping("/reservations/{id}/cancel")
    @Transactional
    public Reservation cancel(@PathVariable Long id) {
        Reservation r = find(id);
        if ("CHECKED_OUT".equals(r.getStatus())) throw ApiException.badRequest("Stay already completed");
        r.setStatus("CANCELLED");
        return r;
    }

    @PostMapping("/reservations/{id}/payment")
    @Transactional
    public Reservation recordPayment(@PathVariable Long id, @RequestParam long amountCents) {
        Reservation r = find(id);
        r.setPaidCents(Math.min(r.getTotalCents(), r.getPaidCents() + amountCents));
        return r;
    }

    /** Today's arrivals, departures and in-house guests for the front desk. */
    @GetMapping("/today")
    @Transactional(readOnly = true)
    public Map<String, Object> today() {
        CurrentUser.requireStaff();
        LocalDate d = LocalDate.now();
        List<Reservation> all = reservations.findAllByCommunityId(CurrentUser.communityId());
        return Map.of(
                "arrivals", all.stream().filter(r -> "BOOKED".equals(r.getStatus()) && r.getCheckIn().equals(d)).toList(),
                "departures", all.stream().filter(r -> "CHECKED_IN".equals(r.getStatus()) && r.getCheckOut().equals(d)).toList(),
                "inHouse", all.stream().filter(r -> "CHECKED_IN".equals(r.getStatus())).toList(),
                "housekeeping", housekeeping.findAllByCommunityId(CurrentUser.communityId()).stream()
                        .filter(t -> t.getDate().equals(d)).toList());
    }

    private Reservation find(Long id) {
        CurrentUser.requireStaff();
        return reservations.findByIdAndCommunityId(id, CurrentUser.communityId())
                .orElseThrow(() -> ApiException.notFound("Reservation"));
    }
}
