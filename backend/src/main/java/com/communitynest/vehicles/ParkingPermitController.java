package com.communitynest.vehicles;

import com.communitynest.auth.CurrentUser;
import com.communitynest.common.ApiException;
import com.communitynest.common.CommunityCrudController;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/parking-permits")
public class ParkingPermitController extends CommunityCrudController<ParkingPermit> {

    private final ParkingPermitRepository permits;
    private final com.communitynest.community.CommunityRepo communities;

    public ParkingPermitController(ParkingPermitRepository repo, ParkingPermitRepository permits, com.communitynest.community.CommunityRepo communities) {
        super(repo, "ParkingPermit");
        this.permits = permits;
        this.communities = communities;
    }

    @Override
    protected boolean residentsMayCreate() {
        return true;
    }

    @Override
    protected boolean residentsSeeOnlyOwn() {
        return true;
    }

    @Override
    protected String[] residentProtectedFields() {
        return new String[]{"status", "permitCode"};
    }

    @Override
    protected void beforeCreate(ParkingPermit p) {
        p.setPlate(Vehicle.normalize(p.getPlate()));
        if (p.getUnitId() == null) p.setUnitId(CurrentUser.get().unitId());
        if (p.getStartsAt() == null) p.setStartsAt(LocalDateTime.now());
        var c = communities.findById(p.getCommunityId()).orElseThrow();
        if (p.getEndsAt() == null) p.setEndsAt(p.getStartsAt().plusHours(Math.min(24, c.getVisitorParkingMaxHours())));
        if (!p.getEndsAt().isAfter(p.getStartsAt())) throw ApiException.badRequest("End must be after start");
        if (!CurrentUser.isStaff()) {
            long hours = Duration.between(p.getStartsAt(), p.getEndsAt()).toHours();
            if (hours > c.getVisitorParkingMaxHours()) {
                throw ApiException.badRequest("Visitor parking is limited to " + c.getVisitorParkingMaxHours() + " hours per pass");
            }
            LocalDateTime monthStart = LocalDate.now().withDayOfMonth(1).atStartOfDay();
            if (p.getUnitId() != null && permits.countByCommunityIdAndUnitIdAndCreatedAtAfter(p.getCommunityId(), p.getUnitId(),
                    monthStart.atZone(ZoneId.systemDefault()).toInstant()) >= c.getVisitorParkingMaxPassesPerMonth()) {
                throw ApiException.badRequest("Your home has used all " + c.getVisitorParkingMaxPassesPerMonth() + " visitor parking passes this month");
            }
        }
        p.setStatus("ACTIVE");
        p.setPermitCode("T" + Long.toString(System.currentTimeMillis() % 1_000_000, 36).toUpperCase());
    }
}
