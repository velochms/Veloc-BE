/*
 * Scheduled blog posts: once a minute, posts whose publish time has passed are switched
 * from "scheduled" to "published", so the admin shows their real state.
 * Visitors don't depend on this job: public queries already treat a due scheduled post
 * as live (see LIVE_SQL). Running it on several instances at once is harmless.
 */
import { logger } from "../../config/logger.js";
import { insightsRepository } from "./insights.repository.js";

const INTERVAL_MS = 60_000;

export function startInsightScheduler() {
  const tick = async () => {
    try {
      const slugs = await insightsRepository.publishDueScheduled();
      if (slugs.length) logger.info({ slugs }, `Published ${slugs.length} scheduled blog post(s)`);
    } catch (err) {
      logger.error({ err }, "Scheduled publishing failed");
    }
  };
  void tick();
  const timer = setInterval(() => void tick(), INTERVAL_MS);
  timer.unref();
  return () => clearInterval(timer);
}
