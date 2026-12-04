package com.communitynest.maintenance;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Work order submitted by a resident or staff member, optionally routed to a vendor. */
@Entity
@Table(name = "maintenance_requests", indexes = {
        @Index(name = "ix_maintenance_requests_communityid", columnList = "communityId"),
        @Index(name = "ix_maintenance_requests_status", columnList = "status"),
        @Index(name = "ix_maintenance_requests_owneruserid", columnList = "ownerUserId"),
        @Index(name = "ix_maintenance_requests_vendoruserid", columnList = "vendorUserId")
})
@Getter
@Setter
public class MaintenanceRequest extends CommunityEntity implements Owned {

    @NotBlank
    @Column(length = 160)
    private String title;
    @Column(length = 4000)
    private String description;
    /** PLUMBING, ELECTRICAL, HVAC, APPLIANCE, PEST, LANDSCAPING, COMMON_AREA, SECURITY, PARKING, OTHER */
    @Column(length = 20)
    private String category = "OTHER";
    /** LOW, NORMAL, HIGH, EMERGENCY */
    @Column(length = 10)
    private String priority = "NORMAL";
    /** OPEN, ASSIGNED, IN_PROGRESS, ON_HOLD, RESOLVED, CLOSED */
    @Column(length = 12)
    private String status = "OPEN";
    private Long unitId;
    @Column(length = 160)
    private String location;
    /** Comma-separated storage keys of photos. */
    @Column(length = 2000)
    private String photoKeys;
    private Long assignedToUserId;
    private Long vendorId;
    private Long vendorUserId;
    private LocalDateTime scheduledFor;
    private Instant resolvedAt;
    private long costCents = 0;
    private Integer rating;
    private boolean permissionToEnter = false;
    @Column(length = 300)
    private String accessNotes;

    /** User who created the record (resident or staff). */
    private Long ownerUserId;
}
