package com.communitynest.maintenance;

import com.communitynest.auth.CurrentUser;
import com.communitynest.common.ApiException;
import com.communitynest.common.CommunityCrudController;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/requests")
public class MaintenanceRequestController extends CommunityCrudController<MaintenanceRequest> {

    private final com.communitynest.notify.NotificationService notify;

    public MaintenanceRequestController(MaintenanceRequestRepository repo, com.communitynest.notify.NotificationService notify) {
        super(repo, "MaintenanceRequest");
        this.notify = notify;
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
        return new String[]{"status", "assignedToUserId", "vendorId", "vendorUserId", "scheduledFor", "resolvedAt", "costCents"};
    }

    @Override
    protected void beforeCreate(MaintenanceRequest r) {
        if (r.getUnitId() == null && !CurrentUser.isStaff()) r.setUnitId(CurrentUser.get().unitId());
        if (r.getPriority() == null) r.setPriority("NORMAL");
    }

    @Override
    protected void afterCreate(MaintenanceRequest r) {
        String title = ("EMERGENCY".equals(r.getPriority()) ? "🚨 Emergency request: " : "New request: ") + r.getTitle();
        notify.toRoles(r.getCommunityId(), List.of(com.communitynest.auth.Role.ADMIN,
                com.communitynest.auth.Role.MANAGER, com.communitynest.auth.Role.STAFF), title,
                r.getCategory() + " · " + (r.getLocation() == null ? "" : r.getLocation()), "requests");
    }
}
