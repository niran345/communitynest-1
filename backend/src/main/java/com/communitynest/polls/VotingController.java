package com.communitynest.polls;

import com.communitynest.auth.CurrentUser;
import com.communitynest.common.ApiException;
import com.communitynest.community.CommunityRepo;
import com.communitynest.community.UnitRepository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.*;

/** Secure e-voting: one vote per unit (weighted by unit vote weight) or per person, with quorum. */
@RestController
@RequestMapping("/api/polls")
public class VotingController {

    private final PollRepository polls;
    private final VoteRepository votes;
    private final UnitRepository units;
    private final CommunityRepo communities;

    public VotingController(PollRepository polls, VoteRepository votes, UnitRepository units, CommunityRepo communities) {
        this.polls = polls;
        this.votes = votes;
        this.units = units;
        this.communities = communities;
    }

    @PostMapping("/{id}/vote")
    @Transactional
    public Map<String, Object> vote(@PathVariable Long id, @RequestParam int option) {
        Poll p = find(id);
        LocalDateTime now = LocalDateTime.now();
        if (!"OPEN".equals(p.getStatus()) || (p.getOpensAt() != null && now.isBefore(p.getOpensAt()))
                || (p.getClosesAt() != null && now.isAfter(p.getClosesAt()))) {
            throw ApiException.badRequest("Voting is not open");
        }
        if (option < 0 || option >= p.getOptions().size()) throw ApiException.badRequest("Unknown option");
        boolean perUnit = communities.findById(p.getCommunityId()).map(c -> c.isVotePerUnit()).orElse(true);
        Long unitId = CurrentUser.get().unitId();
        if (perUnit && unitId == null) throw ApiException.badRequest("Only households can vote on this poll");
        boolean already = perUnit ? votes.existsByPollIdAndUnitId(id, unitId) : votes.existsByPollIdAndUserId(id, CurrentUser.id());
        if (already) throw ApiException.conflict(perUnit ? "Your household has already voted" : "You have already voted");
        Vote v = new Vote();
        v.setCommunityId(p.getCommunityId());
        v.setPollId(id);
        v.setUserId(CurrentUser.id());
        v.setUnitId(unitId);
        v.setOptionIndex(option);
        v.setWeight(perUnit && unitId != null ? units.findById(unitId).map(u -> u.getVoteWeight()).orElse(1.0) : 1.0);
        votes.save(v);
        return Map.of("ok", true);
    }

    @GetMapping("/{id}/results")
    @Transactional(readOnly = true)
    public Map<String, Object> results(@PathVariable Long id) {
        Poll p = find(id);
        List<Vote> all = votes.findByPollId(id);
        double[] tally = new double[p.getOptions().size()];
        for (Vote v : all) if (v.getOptionIndex() < tally.length) tally[v.getOptionIndex()] += v.getWeight();
        List<Map<String, Object>> rows = new ArrayList<>();
        for (int i = 0; i < tally.length; i++) rows.add(Map.of("option", p.getOptions().get(i), "votes", tally[i]));
        long eligible = units.countByCommunityId(p.getCommunityId());
        long votedUnits = all.stream().map(Vote::getUnitId).filter(Objects::nonNull).distinct().count();
        double turnout = eligible == 0 ? 0 : votedUnits * 100.0 / eligible;
        boolean myVote = CurrentUser.get().unitId() != null ? votes.existsByPollIdAndUnitId(id, CurrentUser.get().unitId())
                : votes.existsByPollIdAndUserId(id, CurrentUser.id());
        boolean show = CurrentUser.isStaff() || "CLOSED".equals(p.getStatus()) || myVote;
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("poll", p);
        res.put("results", show ? rows : List.of());
        res.put("totalVotes", all.size());
        res.put("turnoutPercent", Math.round(turnout * 10) / 10.0);
        res.put("quorumMet", turnout >= p.getQuorumPercent());
        res.put("youVoted", myVote);
        return res;
    }

    @PostMapping("/{id}/close")
    @Transactional
    public Poll close(@PathVariable Long id) {
        CurrentUser.requireAdmin();
        Poll p = find(id);
        p.setStatus("CLOSED");
        return p;
    }

    private Poll find(Long id) {
        return polls.findByIdAndCommunityId(id, CurrentUser.communityId()).orElseThrow(() -> ApiException.notFound("Poll"));
    }
}
