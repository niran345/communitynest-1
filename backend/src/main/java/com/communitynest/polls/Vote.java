package com.communitynest.polls;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

@Entity
@Table(name = "votes", indexes = {
        @Index(name = "ix_votes_communityid", columnList = "communityId"),
        @Index(name = "ix_votes_pollid", columnList = "pollId")
})
@Getter
@Setter
public class Vote extends CommunityEntity {

    @NotNull
    private Long pollId;
    private Long userId;
    private Long unitId;
    private int optionIndex;
    private double weight = 1.0;
}
