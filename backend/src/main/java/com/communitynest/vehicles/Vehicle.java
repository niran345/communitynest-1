package com.communitynest.vehicles;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Registered resident vehicle with parking permit / sticker number. */
@Entity
@Table(name = "vehicles", indexes = {
        @Index(name = "ix_vehicles_communityid", columnList = "communityId"),
        @Index(name = "ix_vehicles_plate", columnList = "plate"),
        @Index(name = "ix_vehicles_unitid", columnList = "unitId")
})
@Getter
@Setter
public class Vehicle extends CommunityEntity implements Owned {

    @NotBlank
    @Column(length = 12)
    private String plate;
    @Column(length = 2)
    private String plateState;
    @Column(length = 40)
    private String make;
    @Column(length = 40)
    private String model;
    @Column(length = 30)
    private String color;
    private Integer year;
    /** CAR, SUV, TRUCK, VAN, MOTORCYCLE, RV, BOAT, TRAILER, COMMERCIAL */
    @Column(length = 12)
    private String type = "CAR";
    private Long unitId;
    private boolean electric = false;
    @Column(length = 20)
    private String permitNumber;
    private LocalDate permitExpires;
    /** RFID tag / transponder for automatic gates. */
    @Column(length = 40)
    private String gateTag;
    /** ACTIVE, PENDING, INACTIVE, BANNED */
    @Column(length = 10)
    private String status = "ACTIVE";
    private Long parkingSpaceId;
    @Column(length = 500)
    private String notes;

    public static String normalize(String plate) {
        return plate == null ? null : plate.toUpperCase().replaceAll("[^A-Z0-9]", "");
    }

    /** User who created the record (resident or staff). */
    private Long ownerUserId;
}
