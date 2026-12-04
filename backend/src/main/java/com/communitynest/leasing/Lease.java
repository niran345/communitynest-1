package com.communitynest.leasing;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Lease / rental agreement for a unit, with renewal tracking and e-signature status. */
@Entity
@Table(name = "leases", indexes = {
        @Index(name = "ix_leases_communityid", columnList = "communityId"),
        @Index(name = "ix_leases_unitid", columnList = "unitId"),
        @Index(name = "ix_leases_tenantuserid", columnList = "tenantUserId")
})
@Getter
@Setter
public class Lease extends CommunityEntity {

    @NotNull
    private Long unitId;
    /** Primary tenant's user account (other occupants are listed in tenantNames). */
    private Long tenantUserId;
    @Column(length = 300)
    private String tenantNames;
    @NotNull
    private LocalDate startDate;
    private LocalDate endDate;
    @PositiveOrZero
    private long rentCents;
    @PositiveOrZero
    private long depositCents;
    private int rentDueDay = 1;
    private long lateFeeCents = 5000;
    private int graceDays = 5;
    /** DRAFT, ACTIVE, NOTICE_GIVEN, ENDED, RENEWED */
    @Column(length = 20)
    private String status = "ACTIVE";
    private boolean autoRenew = false;
    private int renewalTermMonths = 12;
    /** Percentage increase applied on renewal, in basis points (300 = 3%). */
    private int renewalIncreaseBps = 0;
    private int renewalNoticeDays = 60;
    private boolean renewalReminderSent = false;
    /** Signed lease PDF in storage. */
    private String documentKey;
    /** NONE, SENT, SIGNED, DECLINED (updated by the e-signature webhook). */
    @Column(length = 20)
    private String signatureStatus = "NONE";
    private String signatureEnvelopeId;
    @Column(length = 4000)
    private String terms;
}
