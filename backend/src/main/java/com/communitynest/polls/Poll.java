package com.communitynest.polls;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Poll, election or bylaw / budget vote with quorum tracking. */
@Entity
@Table(name = "polls", indexes = {
        @Index(name = "ix_polls_communityid", columnList = "communityId")
})
@Getter
@Setter
public class Poll extends CommunityEntity {

    @NotBlank
    @Column(length = 200)
    private String title;
    @Column(length = 4000)
    private String description;
    /** POLL, ELECTION, BYLAW_AMENDMENT, BUDGET_APPROVAL, SURVEY */
    @Column(length = 16)
    private String kind = "POLL";
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "poll_options", joinColumns = @JoinColumn(name = "poll_id"))
    @OrderColumn(name = "position")
    @Column(name = "label", length = 200)
    private List<String> options = new ArrayList<>();
    private LocalDateTime opensAt;
    private LocalDateTime closesAt;
    /** Percentage of units that must vote for the result to count. */
    private int quorumPercent = 0;
    private boolean secretBallot = true;
    /** DRAFT, OPEN, CLOSED */
    @Column(length = 6)
    private String status = "OPEN";
}
