package com.communitynest.visitors;

import com.communitynest.auth.CurrentUser;
import com.communitynest.common.ApiException;
import com.communitynest.common.CommunityCrudController;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/visitor-passes")
public class VisitorPassController extends CommunityCrudController<VisitorPass> {

    private final com.communitynest.vehicles.ParkingPermitRepository permits;

    public VisitorPassController(VisitorPassRepository repo, com.communitynest.vehicles.ParkingPermitRepository permits) {
        super(repo, "VisitorPass");
        this.permits = permits;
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
        return new String[]{"status", "usesCount", "token"};
    }

    @Override
    protected void beforeCreate(VisitorPass p) {
        p.setToken(UUID.randomUUID().toString().replace("-", ""));
        p.setStatus("ACTIVE");
        p.setUsesCount(0);
        if (p.getUnitId() == null) p.setUnitId(CurrentUser.get().unitId());
        if (p.getValidFrom() == null) p.setValidFrom(LocalDateTime.now());
        if (p.getValidTo() == null) p.setValidTo(p.getValidFrom().plusDays(1));
        if (p.getVehiclePlate() != null) p.setVehiclePlate(p.getVehiclePlate().toUpperCase().replaceAll("[^A-Z0-9]", ""));
    }

    @Override
    protected void afterCreate(VisitorPass p) {
        if (p.isNeedsParking() && p.getVehiclePlate() != null && !p.getVehiclePlate().isBlank()) {
            var permit = new com.communitynest.vehicles.ParkingPermit();
            permit.setCommunityId(p.getCommunityId());
            permit.setOwnerUserId(p.getOwnerUserId());
            permit.setUnitId(p.getUnitId());
            permit.setPlate(p.getVehiclePlate());
            permit.setPlateState(p.getVehicleState());
            permit.setVehicleDescription(p.getVehicleDescription());
            permit.setGuestName(p.getGuestName());
            permit.setStartsAt(p.getValidFrom());
            permit.setEndsAt(p.getValidTo());
            permit.setType("VISITOR");
            permit.setVisitorPassId(p.getId());
            permit.setPermitCode("V" + p.getId());
            permits.save(permit);
            p.setParkingPermitId(permit.getId());
        }
    }
}
