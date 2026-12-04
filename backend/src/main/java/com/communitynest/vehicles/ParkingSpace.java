package com.communitynest.vehicles;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** A parking space or garage; can be assigned to a unit and billed monthly. */
@Entity
@Table(name = "parking_spaces", indexes = {
        @Index(name = "ix_parking_spaces_communityid", columnList = "communityId"),
        @Index(name = "ix_parking_spaces_assignedunitid", columnList = "assignedUnitId")
})
@Getter
@Setter
public class ParkingSpace extends CommunityEntity {

    @NotBlank
    @Column(length = 30)
    private String label;
    @Column(length = 60)
    private String lot = "Main lot";
    /** ASSIGNED, RESERVED, VISITOR, EV, ACCESSIBLE, GARAGE, MOTORCYCLE, RV, LOADING */
    @Column(length = 12)
    private String type = "ASSIGNED";
    private Long assignedUnitId;
    private boolean covered = false;
    private long monthlyFeeCents = 0;
    /** AVAILABLE, OCCUPIED, OUT_OF_SERVICE */
    @Column(length = 15)
    private String status = "AVAILABLE";
    @Column(length = 300)
    private String notes;
}
