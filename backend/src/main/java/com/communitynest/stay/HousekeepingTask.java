package com.communitynest.stay;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Cleaning / turnover job, created automatically at each check-out. */
@Entity
@Table(name = "housekeeping_tasks", indexes = {
        @Index(name = "ix_housekeeping_tasks_communityid", columnList = "communityId"),
        @Index(name = "ix_housekeeping_tasks_date", columnList = "date"),
        @Index(name = "ix_housekeeping_tasks_assignedtouserid", columnList = "assignedToUserId")
})
@Getter
@Setter
public class HousekeepingTask extends CommunityEntity {

    @NotNull
    private Long unitId;
    private Long reservationId;
    @NotNull
    private LocalDate date;
    /** TURNOVER, DEEP_CLEAN, INSPECTION, LINEN, RESTOCK, COMMON_AREA */
    @Column(length = 12)
    private String type = "TURNOVER";
    private Long assignedToUserId;
    /** PENDING, IN_PROGRESS, DONE, ISSUE */
    @Column(length = 12)
    private String status = "PENDING";
    @Column(length = 4000)
    private String checklistJson = "[]";
    @Column(length = 1000)
    private String notes;
}
