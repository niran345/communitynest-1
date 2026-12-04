package com.communitynest.polls;

import com.communitynest.auth.CurrentUser;
import com.communitynest.common.ApiException;
import com.communitynest.common.CommunityCrudController;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/polls")
public class PollController extends CommunityCrudController<Poll> {


    public PollController(PollRepository repo) {
        super(repo, "Poll");
    }

    @Override
    protected boolean adminOnlyWrite() {
        return true;
    }
}
