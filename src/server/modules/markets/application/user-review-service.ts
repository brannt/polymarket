import type { ManualStatus, MarketSource, ReviewPatch } from "../domain/market";
import { MANUAL_STATUS_VALUES } from "../domain/market";
import type { ReviewRepository } from "./ports";

export interface ReviewUpdateInput {
  source: MarketSource;
  marketId: string;
  shortlisted?: boolean;
  hidden?: boolean;
  manualStatus?: string;
  notes?: string;
  userTags?: string[];
}

export interface ReviewUpdateResult {
  source: MarketSource;
  marketId: string;
  shortlisted: boolean;
  hidden: boolean;
  manualStatus: ManualStatus;
  notes: string;
  userTags: string[];
  updatedAt: string;
}

function isValidManualStatus(value: string): value is ManualStatus {
  return (MANUAL_STATUS_VALUES as readonly string[]).includes(value);
}

export function validateReviewInput(input: ReviewUpdateInput): string[] {
  const errors: string[] = [];

  if (input.manualStatus !== undefined && !isValidManualStatus(input.manualStatus)) {
    errors.push(
      `Invalid manualStatus "${input.manualStatus}". Must be one of: ${MANUAL_STATUS_VALUES.join(", ")}`,
    );
  }

  if (input.userTags !== undefined) {
    if (!Array.isArray(input.userTags)) {
      errors.push("userTags must be an array of strings");
    } else {
      for (const tag of input.userTags) {
        if (typeof tag !== "string" || tag.trim() === "") {
          errors.push(`Invalid user tag: ${JSON.stringify(tag)}`);
        }
      }
    }
  }

  return errors;
}

export interface UserReviewDeps {
  reviews: ReviewRepository;
}

export interface SetEventHiddenInput {
  source: MarketSource;
  eventId: string;
  hidden: boolean;
}

export interface SetEventHiddenResult {
  source: MarketSource;
  eventId: string;
  hidden: boolean;
  affectedMarketIds: string[];
}

export function setEventHidden(
  deps: UserReviewDeps,
  input: SetEventHiddenInput,
): SetEventHiddenResult {
  if (!input.eventId || input.eventId.trim() === "") {
    throw new Error("eventId is required");
  }
  const result = deps.reviews.setHiddenByEventId(
    input.source,
    input.eventId,
    input.hidden,
  );
  return {
    source: input.source,
    eventId: input.eventId,
    hidden: input.hidden,
    affectedMarketIds: result.affectedMarketIds,
  };
}

export function updateReview(
  deps: UserReviewDeps,
  input: ReviewUpdateInput,
): ReviewUpdateResult {
  const patch: ReviewPatch = {
    source: input.source,
    marketId: input.marketId,
    shortlisted: input.shortlisted,
    hidden: input.hidden,
    manualStatus: input.manualStatus as ManualStatus | undefined,
    notes: input.notes,
    userTags: input.userTags,
  };

  const review = deps.reviews.upsertReview(patch);

  return {
    source: review.source,
    marketId: review.marketId,
    shortlisted: review.shortlisted,
    hidden: review.hidden,
    manualStatus: review.manualStatus,
    notes: review.notes,
    userTags: review.userTags,
    updatedAt: review.updatedAt,
  };
}
