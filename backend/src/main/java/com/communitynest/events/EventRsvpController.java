package com.communitynest.events;

import com.communitynest.auth.CurrentUser;
import com.communitynest.common.ApiException;
import com.communitynest.common.CommunityCrudController;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/rsvps")
public class EventRsvpController extends CommunityCrudController<EventRsvp> {


    public EventRsvpController(EventRsvpRepository repo) {
        super(repo, "EventRsvp");
    }

    @Override
    protected boolean residentsMayCreate() {
        return true;
    }
}
