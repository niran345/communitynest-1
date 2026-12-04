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
@RequestMapping("/api/parking-violations")
public class ParkingViolationController extends CommunityCrudController<ParkingViolation> {

    private final VehicleRepository vehicles;
    private final com.communitynest.community.CommunityRepo communities;
    private final com.communitynest.billing.BillingService billing;
    private final com.communitynest.notify.NotificationService notify;

    public ParkingViolationController(ParkingViolationRepository repo, VehicleRepository vehicles, com.communitynest.community.CommunityRepo communities, com.communitynest.billing.BillingService billing, com.communitynest.notify.NotificationService notify) {
        super(repo, "ParkingViolation");
        this.vehicles = vehicles;
        this.communities = communities;
        this.billing = billing;
        this.notify = notify;
    }

    @Override
    protected boolean residentsSeeOnlyOwn() {
        return true;
    }

    @Override
    protected String residentFilterField() {
        return "unitId";
    }

    @Override
    protected void beforeCreate(ParkingViolation v) {
        v.setPlate(Vehicle.normalize(v.getPlate()));
        v.setReportedByUserId(CurrentUser.id());
        if (v.getObservedAt() == null) v.setObservedAt(LocalDateTime.now());
        vehicles.findFirstByCommunityIdAndPlateAndStatus(v.getCommunityId(), v.getPlate(), "ACTIVE").ifPresent(car -> {
            v.setVehicleId(car.getId());
            if (v.getUnitId() == null) v.setUnitId(car.getUnitId());
        });
        if ("FINE".equals(v.getAction()) && v.getFineCents() == 0) {
            v.setFineCents(communities.findById(v.getCommunityId()).map(c -> c.getParkingViolationFineCents()).orElse(5000L));
        }
    }

    @Override
    protected void afterCreate(ParkingViolation v) {
        if (v.getUnitId() == null) return;
        if (v.getFineCents() > 0) {
            var inv = billing.charge(v.getCommunityId(), v.getUnitId(), null,
                    "Parking violation " + v.getType() + " (" + v.getPlate() + ")", "FINE", v.getFineCents(),
                    LocalDate.now().plusDays(15), "VIOLATION", v.getId());
            v.setInvoiceId(inv.getId());
        }
        notify.toUnit(v.getCommunityId(), v.getUnitId(), "🚗 Parking notice: " + v.getAction(),
                v.getPlate() + " · " + v.getType() + (v.getLocation() == null ? "" : " at " + v.getLocation())
                        + (v.getFineCents() > 0 ? " · fine $" + v.getFineCents() / 100 : ""), "parking");
    }
}
