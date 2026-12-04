package com.communitynest.stay;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Seasonal / weekend nightly rate override. */
@Entity
@Table(name = "rate_rules", indexes = {
        @Index(name = "ix_rate_rules_communityid", columnList = "communityId")
})
@Getter
@Setter
public class RateRule extends CommunityEntity {

    /** Empty = applies to every short-stay unit. */
    private Long unitId;
    @NotBlank
    @Column(length = 80)
    private String name;
    @NotNull
    private LocalDate startDate;
    @NotNull
    private LocalDate endDate;
    @Positive
    private long nightlyRateCents;
    private int minNights = 1;
    private boolean weekendOnly = false;
}
