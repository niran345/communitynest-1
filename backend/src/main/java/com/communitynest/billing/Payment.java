package com.communitynest.billing;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Money received against an invoice. */
@Entity
@Table(name = "payments", indexes = {
        @Index(name = "ix_payments_communityid", columnList = "communityId"),
        @Index(name = "ix_payments_invoiceid", columnList = "invoiceId"),
        @Index(name = "ix_payments_unitid", columnList = "unitId")
})
@Getter
@Setter
public class Payment extends CommunityEntity {

    private Long invoiceId;
    private Long unitId;
    @Positive
    private long amountCents;
    /** CARD, ACH, CHECK, CASH, MONEY_ORDER, OTHER */
    @Column(length = 15)
    private String method = "CARD";
    @Column(length = 120)
    private String reference;
    private Instant paidAt;
    /** PENDING, SUCCEEDED, FAILED, REFUNDED */
    @Column(length = 12)
    private String status = "SUCCEEDED";
    @Column(length = 120)
    private String stripeSessionId;
    private Long recordedByUserId;
}
