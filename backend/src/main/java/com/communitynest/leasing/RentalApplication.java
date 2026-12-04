package com.communitynest.leasing;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Rental application with tenant-screening status and decision. */
@Entity
@Table(name = "rental_applications", indexes = {
        @Index(name = "ix_rental_applications_communityid", columnList = "communityId")
})
@Getter
@Setter
public class RentalApplication extends CommunityEntity implements Owned {

    private Long unitId;
    @NotBlank
    @Column(length = 120)
    private String applicantName;
    @NotBlank
    @Email
    private String email;
    @Column(length = 30)
    private String phone;
    private LocalDate desiredMoveIn;
    @PositiveOrZero
    private long monthlyIncomeCents;
    private String employer;
    private String currentAddress;
    private Integer occupants;
    private boolean pets;
    @Column(length = 1500)
    private String references;
    /** Applicant agreed to a credit / background / eviction check (FCRA consent). */
    private boolean screeningConsent;
    /** NOT_STARTED, REQUESTED, COMPLETED */
    @Column(length = 20)
    private String screeningStatus = "NOT_STARTED";
    private Integer screeningScore;
    @Column(length = 40)
    private String screeningProvider;
    private String screeningReportKey;
    /** PENDING, APPROVED, DECLINED, WAITLIST */
    @Column(length = 20)
    private String decision = "PENDING";
    @Column(length = 1500)
    private String decisionNotes;

    /** User who created the record (resident or staff). */
    private Long ownerUserId;
}
