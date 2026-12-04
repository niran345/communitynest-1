package com.communitynest.visitors;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Guest pass with a QR code; optionally reserves visitor parking for the guest's car. */
@Entity
@Table(name = "visitor_passes", indexes = {
        @Index(name = "ix_visitor_passes_communityid", columnList = "communityId"),
        @Index(name = "ix_visitor_passes_token", columnList = "token"),
        @Index(name = "ix_visitor_passes_vehicleplate", columnList = "vehiclePlate")
})
@Getter
@Setter
public class VisitorPass extends CommunityEntity implements Owned {

    @NotBlank
    @Column(length = 120)
    private String guestName;
    @Column(length = 30)
    private String guestPhone;
    /** ONE_TIME, RECURRING, PERMANENT, DELIVERY, CONTRACTOR, RIDESHARE, PARTY */
    @Column(length = 12)
    private String type = "ONE_TIME";
    private Long unitId;
    private LocalDateTime validFrom;
    private LocalDateTime validTo;
    /** For RECURRING passes, e.g. "MON,WED,FRI". */
    @Column(length = 30)
    private String recurringDays;
    private int maxUses = 1;
    private int usesCount = 0;
    @Column(length = 12)
    private String vehiclePlate;
    @Column(length = 2)
    private String vehicleState;
    @Column(length = 80)
    private String vehicleDescription;
    private boolean needsParking = false;
    private Long parkingPermitId;
    @Column(length = 40)
    private String token;
    /** ACTIVE, USED, EXPIRED, REVOKED */
    @Column(length = 10)
    private String status = "ACTIVE";
    @Column(length = 500)
    private String notes;

    /** User who created the record (resident or staff). */
    private Long ownerUserId;
}
