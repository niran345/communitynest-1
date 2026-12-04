package com.communitynest.vehicles;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Temporary / visitor parking permit, limited by the community's hours-per-pass and passes-per-month rules. */
@Entity
@Table(name = "parking_permits", indexes = {
        @Index(name = "ix_parking_permits_communityid", columnList = "communityId"),
        @Index(name = "ix_parking_permits_plate", columnList = "plate"),
        @Index(name = "ix_parking_permits_endsat", columnList = "endsAt")
})
@Getter
@Setter
public class ParkingPermit extends CommunityEntity implements Owned {

    @NotBlank
    @Column(length = 12)
    private String plate;
    @Column(length = 2)
    private String plateState;
    @Column(length = 80)
    private String vehicleDescription;
    @Column(length = 120)
    private String guestName;
    private Long unitId;
    private Long parkingSpaceId;
    private LocalDateTime startsAt;
    private LocalDateTime endsAt;
    /** VISITOR, TEMPORARY, CONTRACTOR, MOVING, RENTAL */
    @Column(length = 12)
    private String type = "VISITOR";
    /** ACTIVE, EXPIRED, REVOKED */
    @Column(length = 10)
    private String status = "ACTIVE";
    private Long visitorPassId;
    @Column(length = 12)
    private String permitCode;

    /** User who created the record (resident or staff). */
    private Long ownerUserId;
}
