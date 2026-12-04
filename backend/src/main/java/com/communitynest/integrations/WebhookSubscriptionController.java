package com.communitynest.integrations;

import com.communitynest.auth.CurrentUser;
import com.communitynest.common.ApiException;
import com.communitynest.common.CommunityCrudController;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/webhooks")
public class WebhookSubscriptionController extends CommunityCrudController<WebhookSubscription> {


    public WebhookSubscriptionController(WebhookSubscriptionRepository repo) {
        super(repo, "WebhookSubscription");
    }

    @Override
    protected boolean adminOnlyWrite() {
        return true;
    }

    @Override
    protected boolean staffOnlyRead() {
        return true;
    }
}
