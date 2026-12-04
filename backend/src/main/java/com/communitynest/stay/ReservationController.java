package com.communitynest.stay;

import com.communitynest.auth.CurrentUser;
import com.communitynest.common.ApiException;
import com.communitynest.common.CommunityCrudController;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/reservations")
public class ReservationController extends CommunityCrudController<Reservation> {

    private final ReservationRepository reservations;
    private final com.communitynest.community.UnitRepository units;
    private final RateRuleRepository rates;

    public ReservationController(ReservationRepository repo, ReservationRepository reservations, com.communitynest.community.UnitRepository units, RateRuleRepository rates) {
        super(repo, "Reservation");
        this.reservations = reservations;
        this.units = units;
        this.rates = rates;
    }

    @Override
    protected boolean staffOnlyRead() {
        return true;
    }

    @Override
    protected void beforeCreate(Reservation r) {
        validateAndPrice(r, null);
    }

    @Override
    protected void beforeUpdate(Reservation existing, Reservation r) {
        if (!Objects.equals(existing.getCheckIn(), r.getCheckIn()) || !Objects.equals(existing.getCheckOut(), r.getCheckOut())
                || !Objects.equals(existing.getUnitId(), r.getUnitId())) {
            validateAndPrice(r, existing.getId());
        }
    }

    private void validateAndPrice(Reservation r, Long ignoreId) {
        var unit = units.findByIdAndCommunityId(r.getUnitId(), CurrentUser.communityId())
                .orElseThrow(() -> ApiException.notFound("Unit"));
        if (!unit.isShortStay()) throw ApiException.badRequest("Unit " + unit.getNumber() + " is not set up for short stays");
        if (r.getCheckIn() == null || r.getCheckOut() == null || !r.getCheckOut().isAfter(r.getCheckIn())) {
            throw ApiException.badRequest("Check-out must be after check-in");
        }
        if (r.getGuests() > unit.getMaxGuests()) throw ApiException.badRequest("Maximum " + unit.getMaxGuests() + " guests");
        boolean clash = reservations.findAllByCommunityId(CurrentUser.communityId()).stream()
                .anyMatch(o -> o.getUnitId().equals(r.getUnitId()) && !o.getId().equals(ignoreId)
                        && !List.of("CANCELLED", "NO_SHOW", "CHECKED_OUT").contains(o.getStatus())
                        && o.getCheckIn().isBefore(r.getCheckOut()) && r.getCheckIn().isBefore(o.getCheckOut()));
        if (clash) throw ApiException.conflict("Those dates overlap another reservation");
        long total = 0;
        var ruleList = rates.findAllByCommunityId(CurrentUser.communityId());
        for (LocalDate d = r.getCheckIn(); d.isBefore(r.getCheckOut()); d = d.plusDays(1)) {
            final LocalDate day = d;
            boolean weekend = day.getDayOfWeek() == DayOfWeek.FRIDAY || day.getDayOfWeek() == DayOfWeek.SATURDAY;
            long nightly = ruleList.stream()
                    .filter(x -> x.getUnitId() == null || x.getUnitId().equals(r.getUnitId()))
                    .filter(x -> !day.isBefore(x.getStartDate()) && !day.isAfter(x.getEndDate()))
                    .filter(x -> !x.isWeekendOnly() || weekend)
                    .mapToLong(RateRule::getNightlyRateCents).max().orElse(unit.getNightlyRateCents());
            total += nightly;
        }
        long nights = r.getCheckOut().toEpochDay() - r.getCheckIn().toEpochDay();
        r.setNightlyRateCents(total / nights);
        r.setCleaningFeeCents(unit.getCleaningFeeCents());
        long subtotal = total + unit.getCleaningFeeCents();
        r.setTaxCents(subtotal * unit.getLodgingTaxBps() / 10_000);
        r.setTotalCents(subtotal + r.getTaxCents());
        if (r.getAccessCode() == null) r.setAccessCode(String.format("%04d", new Random().nextInt(10_000)));
    }
}
