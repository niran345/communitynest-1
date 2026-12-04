package com.communitynest.accounting;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Contractor or supplier: maintenance tickets can be routed to vendors. */
@Entity
@Table(name = "vendors", indexes = {
        @Index(name = "ix_vendors_communityid", columnList = "communityId")
})
@Getter
@Setter
public class Vendor extends CommunityEntity {

    @NotBlank
    @Column(length = 140)
    private String name;
    /** PLUMBING, ELECTRICAL, HVAC, LANDSCAPING, CLEANING, PEST, ROOFING, GENERAL, SECURITY, TOWING, OTHER */
    @Column(length = 30)
    private String trade = "GENERAL";
    private String contactName;
    @Email
    private String email;
    @Column(length = 30)
    private String phone;
    /** Linked login (role VENDOR) so the vendor can see and update assigned work orders. */
    private Long userId;
    private LocalDate insuranceExpiry;
    @Column(length = 60)
    private String licenseNumber;
    private boolean w9OnFile = false;
    @Column(length = 30)
    private String taxId;
    private double ratingAvg = 0;
    private boolean active = true;
    @Column(length = 1000)
    private String notes;
}
