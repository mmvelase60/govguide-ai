# Release acceptance and policy review

## Release record

Record the release version, environment, date, deployment owner, policy owner,
acceptance evidence and decision. Keep the record with the organisation's
release records.

## Policy-owner review

1. Open Review & operations and select the pending document.
2. Compare the title, version, source, effective date and extracted sections
   with the official source. Check for missing tables, OCR errors, amendments
   and conflicting or superseded material.
3. Confirm the document owner and whether the version is in force. Record
   the basis for the decision in the reason field. Reject material needing
   correction and submit a corrected version for review.
4. Record the responsible policy owner's sign-off in the organisation's
   approval record. The application records the signed-in user's name and
   reason. The organisation must establish who may make the decision.
5. Test representative questions and inspect the cited passages. Escalate
   conflicting or incomplete evidence to the policy owner.

## Operational acceptance

1. Run database migrations in the target environment.
2. Start the web process and at least one document worker.
3. Run `npm.cmd run accept -- --production` with `GOVGUIDE_BASE_URL` set to
   the target application URL. Save the output with the release record.
4. Submit a public or synthetic document, observe completion, review it and
   confirm the resulting status and citations.
5. Validate model answers against a policy-owner-approved question set when
   the live model is in use. Local evaluation does not cover model quality.
6. Rehearse database restoration and interrupted-job recovery in a staging
   environment. Record recovery time and the outcome.
7. Obtain the deployment owner's and policy owner's decisions before release.

## Operating response

If readiness fails, inspect the web and worker process status and database
availability. If the queue grows, check active workers and failed-job counts.
Resolve the underlying processing problem before resubmitting failed files.
For a bad policy answer, capture the cited version and question, refer it to
the policy owner, and record the correction through the document workflow.

For a release rollback, stop new submissions, allow active work to finish
where practical, restore the previous application release, and confirm
readiness and representative answers. Coordinate any database restoration
with the database owner because it may discard later changes.

## Release evidence tooling

Use `npm.cmd run evaluate:live -- --report live-evaluation.json` to collect
model results when an approved Gemini configuration is available. Review
answer accuracy with the policy owner. Then use the release record commands
in the README to record the decisions and evidence references. The release
check remains pending until all four decisions have been recorded.
