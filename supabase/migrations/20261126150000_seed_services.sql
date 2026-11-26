-- ==============================================================================
-- AURTWIZ BUSINESS OS — SEED STANDARDIZED 31 DIVISION SERVICES
-- ==============================================================================
-- Populates public.services from the 7 core business divisions idempotently.
-- ==============================================================================

INSERT INTO public.services (division_id, name, description, base_price, currency, status)
SELECT d.id, s.name, s.description, s.base_price, 'USD', 'active'
FROM (
  VALUES
    -- Technology & Development
    ('technology', 'Web Development', 'Modern full-stack web applications & portals', 3500.00),
    ('technology', 'AI Automation', 'Autonomous workflows, agent integration, LLM pipelines', 4500.00),
    ('technology', 'Custom Software Development', 'Tailored enterprise software & API architectures', 6000.00),
    ('technology', 'Business Process Automation', 'Streamlining repetitive company operations', 2800.00),
    -- Creative & Design
    ('creative-design', 'Video Editing', 'Post-production, motion graphics, and color grading', 1200.00),
    ('creative-design', 'Graphic Designing', 'Marketing collaterals, digital assets, print systems', 900.00),
    ('creative-design', 'UI/UX Design', 'User interfaces, wireframes, prototypes, design tokens', 2500.00),
    ('creative-design', 'Branding & Visual Identity', 'Brand books, logos, typography, visual voice', 2200.00),
    -- Digital Marketing & Growth
    ('digital-marketing', 'Digital Marketing', 'Multi-channel inbound and outbound acquisition', 2000.00),
    ('digital-marketing', 'Social Media Management', 'Channel operations, publishing calendar, engagement', 1500.00),
    ('digital-marketing', 'Copywriting', 'High-converting sales copy, emails, and landing pages', 1100.00),
    ('digital-marketing', 'Content Strategy', 'Long-term content calendars, SEO, thought leadership', 1600.00),
    ('digital-marketing', 'Social Media Advertising', 'Paid campaigns across Meta, Google, LinkedIn, TikTok', 1800.00),
    -- Media House
    ('media-house', 'Video Production', 'End-to-end studio & on-location video shooting', 4000.00),
    ('media-house', 'Promotional Videos', 'High-energy commercial advertisements & teasers', 2500.00),
    ('media-house', 'Creative Content Production', 'Original digital series, podcasts, and shorts', 2000.00),
    ('media-house', 'Brand Campaigns', 'Large-scale multimedia campaigns and narratives', 5500.00),
    ('media-house', 'Digital Media Production', 'Omnichannel digital media formats and reels', 1800.00),
    -- Gaming & Esports
    ('gaming-esports', 'Esports Management', 'Pro player contracts, tournament logistics, sponsorships', 3000.00),
    ('gaming-esports', 'Esports Events', 'Live broadcast tournaments, lan parties, leagues', 4500.00),
    ('gaming-esports', 'Gaming Community Management', 'Discord guilds, community moderation, retention', 1400.00),
    ('gaming-esports', 'Gaming Events', 'Showmatches, streamer invitationals, expos', 3200.00),
    -- Gaming Development & Marketplace
    ('gaming-marketplace', 'FiveM Script Development', 'Custom Lua/C# frameworks, UI NUI scripts, systems', 1500.00),
    ('gaming-marketplace', 'FiveM Script Store', 'Direct-to-consumer digital marketplace for scripts & assets', 120.00),
    ('gaming-marketplace', 'Custom Gaming Scripts', 'Bespoke gameplay mechanics, anticheat, job systems', 2200.00),
    ('gaming-marketplace', 'Gaming Server Solutions', 'Dedicated server setup, optimization, database bridges', 1800.00),
    -- Freelancing Agency
    ('freelancing', 'Client Acquisition', 'Freelance client outreach, proposal drafting, closing', 1500.00),
    ('freelancing', 'Freelance Project Management', 'Milestone management, client reviews, delivery cycles', 1800.00),
    ('freelancing', 'Resource Management', 'Contractor bench, vetting, hourly capacity tracking', 1600.00),
    ('freelancing', 'Outsourcing Services', 'Flexible staff augmentation for external agencies', 2400.00),
    ('freelancing', 'Freelance Team Coordination', 'Distributed squad sync, code reviews, QA oversight', 1900.00)
) AS s(division_slug, name, description, base_price)
JOIN public.divisions d ON d.slug = s.division_slug
WHERE NOT EXISTS (
  SELECT 1 FROM public.services existing
  WHERE existing.division_id = d.id AND existing.name = s.name
);
