package com.communitynest.chat;

import com.communitynest.common.CommunityRepository;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface ChatMessageRepository extends CommunityRepository<ChatMessage> {
    List<ChatMessage> findByChannelIdOrderByIdDesc(Long channelId, Pageable pageable);

    List<ChatMessage> findByChannelIdAndIdLessThanOrderByIdDesc(Long channelId, Long before, Pageable pageable);
}
