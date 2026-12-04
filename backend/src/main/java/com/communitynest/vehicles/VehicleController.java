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
@RequestMapping("/api/vehicles")
public class VehicleController extends CommunityCrudController<Vehicle> {

    private final VehicleRepository vehicles;
    private final com.communitynest.community.CommunityRepo communities;

    public VehicleController(VehicleRepository repo, VehicleRepository vehicles, com.communitynest.community.CommunityRepo communities) {
        super(repo, "Vehicle");
        this.vehicles = vehicles;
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
        return new String[]{"permitNumber", "status", "parkingSpaceId"};
    }

    @Override
    protected void beforeCreate(Vehicle v) {
        v.setPlate(Vehicle.normalize(v.getPlate()));
        if (v.getUnitId() == null) v.setUnitId(CurrentUser.get().unitId());
        if (vehicles.existsByCommunityIdAndPlateAndStatusNot(v.getCommunityId(), v.getPlate(), "INACTIVE")) {
            throw ApiException.conflict("Plate " + v.getPlate() + " is already registered");
        }
        int max = communities.findById(v.getCommunityId()).map(c -> c.getMaxVehiclesPerUnit()).orElse(3);
        if (!CurrentUser.isStaff() && v.getUnitId() != null
                && vehicles.countByCommunityIdAndUnitIdAndStatus(v.getCommunityId(), v.getUnitId(), "ACTIVE") >= max) {
            throw ApiException.badRequest("Your home already has the maximum of " + max + " vehicles. Remove one first.");
        }
        v.setStatus("ACTIVE");
        v.setPermitNumber("P" + Year.now().getValue() % 100 + "-" + String.format("%05d", vehicles.count() + 1));
        if (v.getPermitExpires() == null) v.setPermitExpires(LocalDate.now().plusYears(1));
    }

    @Override
    protected void beforeUpdate(Vehicle existing, Vehicle incoming) {
        incoming.setPlate(Vehicle.normalize(incoming.getPlate()));
    }
}
