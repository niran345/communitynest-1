package com.communitynest.vehicles;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Parking rule violation: warning, fine (billed to the unit), boot or tow. */
@Entity
@Table(name = "parking_violations", indexes = {
        @Index(name = "ix_parking_violations_communityid", columnList = "communityId"),
        @Index(name = "ix_parking_violations_plate", columnList = "plate"),
        @Index(name = "ix_parking_violations_unitid", columnList = "unitId")
})
@Getter
@Setter
public class ParkingViolation extends CommunityEntity {

    @NotBlank
    @Column(length = 12)
    private String plate;
    @Column(length = 2)
    private String plateState;
    private Long vehicleId;
    private Long unitId;
    /** NO_PERMIT, EXPIRED_PERMIT, WRONG_SPACE, FIRE_LANE, ACCESSIBLE_SPACE, VISITOR_OVERSTAY, ABANDONED, DOUBLE_PARKED, OVERNIGHT, COMMERCIAL, OTHER */
    @Column(length = 20)
    private String type = "NO_PERMIT";
    @Column(length = 120)
    private String location;
    private LocalDateTime observedAt;
    @Column(length = 2000)
    private String photoKeys;
    /** WARNING, FINE, BOOT, TOW */
    @Column(length = 8)
    private String action = "WARNING";
    /** OPEN, PAID, APPEALED, DISMISSED, RESOLVED */
    @Column(length = 10)
    private String status = "OPEN";
    private long fineCents = 0;
    private Long invoiceId;
    @Column(length = 120)
    private String towCompany;
    private Long reportedByUserId;
    @Column(length = 1000)
    private String notes;
    @Column(length = 1000)
    private String appealText;
}
