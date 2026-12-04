package com.communitynest.events;

import com.communitynest.common.CommunityRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface CommunityEventRepository extends CommunityRepository<CommunityEvent> {
    List<CommunityEvent> findTop5ByCommunityIdAndStartsAtAfterOrderByStartsAtAsc(Long communityId, LocalDateTime after);
}
