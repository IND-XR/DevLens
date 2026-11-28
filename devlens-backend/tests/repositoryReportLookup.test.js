import assert from "node:assert/strict";
import test from "node:test";

import {
  findReviewByReviewOrRepositoryId,
} from "../routes/repositories.js";

function createQuery(value, recordSort) {
  return {
    populate(path) {
      assert.equal(path, "repository");
      return Promise.resolve(value);
    },
    sort(sort) {
      recordSort(sort);
      return this;
    },
  };
}

test("report lookup resolves a repository ID to its latest user's review", async () => {
  const repository = { _id: "repository-1" };
  const latestReview = { _id: "review-latest", repository };
  const reviewQueries = [];
  let repositoryQuery;
  let sortValue;
  const ReviewModel = {
    findOne(query) {
      reviewQueries.push(query);
      return createQuery(
        reviewQueries.length === 1 ? null : latestReview,
        (value) => {
          sortValue = value;
        }
      );
    },
  };
  const RepositoryModel = {
    async findOne(query) {
      repositoryQuery = query;
      return repository;
    },
  };

  const review = await findReviewByReviewOrRepositoryId(
    repository._id,
    "user-1",
    { ReviewModel, RepositoryModel }
  );

  assert.equal(review, latestReview);
  assert.deepEqual(repositoryQuery, {
    _id: repository._id,
    user: "user-1",
  });
  assert.deepEqual(reviewQueries, [
    { _id: repository._id, user: "user-1" },
    { repository: repository._id, user: "user-1" },
  ]);
  assert.deepEqual(sortValue, { createdAt: -1 });
});

test("report lookup keeps direct review IDs working", async () => {
  const directReview = { _id: "review-1" };
  let repositoryLookedUp = false;
  const ReviewModel = {
    findOne(query) {
      assert.deepEqual(query, { _id: "review-1", user: "user-1" });
      return createQuery(directReview, () => {
        assert.fail("Direct review lookups should not be sorted");
      });
    },
  };
  const RepositoryModel = {
    async findOne() {
      repositoryLookedUp = true;
      return null;
    },
  };

  const review = await findReviewByReviewOrRepositoryId(
    directReview._id,
    "user-1",
    { ReviewModel, RepositoryModel }
  );

  assert.equal(review, directReview);
  assert.equal(repositoryLookedUp, false);
});

test("report lookup returns null when neither a review nor owned repository exists", async () => {
  const ReviewModel = {
    findOne() {
      return createQuery(null, () => {});
    },
  };
  const RepositoryModel = {
    async findOne(query) {
      assert.deepEqual(query, { _id: "unknown-id", user: "user-1" });
      return null;
    },
  };

  const review = await findReviewByReviewOrRepositoryId(
    "unknown-id",
    "user-1",
    { ReviewModel, RepositoryModel }
  );

  assert.equal(review, null);
});
