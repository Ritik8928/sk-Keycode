"""Real-data aggregation helpers for the Student Dashboard view."""

from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

from .ids import to_dt_or_none, utc_now_naive


_ENROLLED_TRACK_KEYWORDS: List[Tuple[Tuple[str, ...], List[str]]] = [
    (("python", "machine learning", "data science", "ml", "ai"), ["python", "data-science", "machine-learning", "sql", "mysql"]),
    (("java", "dsa"), ["java", "dsa", "git-github", "sql"]),
    (("c & c++", "c++", "cpp"), ["c", "cpp", "dsa", "git-github"]),
    (("full stack", "web", "react", "node", "mern", "frontend"), ["html", "css", "javascript", "reactjs", "nodejs", "sql"]),
]
_DEFAULT_PRIORITY_SLUGS = ["python", "data-science", "machine-learning", "html", "javascript", "sql"]


def resolve_student_identity(
    user_doc: Dict[str, Any],
    full_user: Dict[str, Any],
    enquiry_doc: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Return Student Details identity payload: Registration ID, Student ID, and Admin-assigned Course."""
    del enquiry_doc  # Enquiry ID removed from Your Student Details card
    reg_id = str(user_doc.get("registrationId") or "").strip() or None
    official_id = str(user_doc.get("officialStudentId") or "").strip() or None
    is_official = bool(user_doc.get("isOfficialStudent") and official_id)
    role = str(user_doc.get("role") or "STUDENT").upper()

    assigned_course = str(full_user.get("course") or "").strip() or None

    display_reg_id = reg_id or "-"
    display_student_id = official_id if is_official else "-"
    display_course = (assigned_course or "-") if is_official else "-"

    if reg_id:
        active_student_id: Optional[str] = reg_id
    elif not is_official and not official_id and role != "ADMIN":
        active_student_id = str(user_doc.get("studentId") or "").strip() or None
        if active_student_id:
            display_reg_id = active_student_id
    else:
        active_student_id = None

    enrollment_number: Optional[str] = official_id if is_official else None

    return {
        "registrationId": display_reg_id,
        "studentId": display_student_id,
        "course": display_course,
        "activeStudentId": active_student_id,
        "enrollmentNumber": enrollment_number,
        "isOfficialStudent": is_official,
        "statusLabel": "Official Student" if is_official else "Registered User",
    }


def _select_track_slugs(enrolled_course: str, valid_slugs: set) -> List[str]:
    norm = enrolled_course.strip().lower()
    matched: List[str] = []
    if norm:
        for keywords, slugs in _ENROLLED_TRACK_KEYWORDS:
            if any(kw in norm for kw in keywords):
                matched.extend(s for s in slugs if s in valid_slugs and s not in matched)
    for fallback_slug in _DEFAULT_PRIORITY_SLUGS:
        if fallback_slug in valid_slugs and fallback_slug not in matched:
            matched.append(fallback_slug)
    return matched


def build_course_progress(
    full_user: Dict[str, Any],
    subjects_summary: List[Dict[str, Any]],
    completed_topics: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """Compute real subject & overall completion percentages from completed_lessons and lessons."""
    completed_by_slug: Dict[str, set] = {}
    latest_completed: Optional[Tuple[datetime, str, str]] = None

    for item in completed_topics or []:
        s_slug = str(item.get("subjectSlug") or "").strip().lower()
        t_slug = str(item.get("topicSlug") or "").strip().lower()
        if not s_slug or not t_slug:
            continue
        completed_by_slug.setdefault(s_slug, set()).add(t_slug)
        dt = to_dt_or_none(item.get("completedAt"))
        if dt is not None and (latest_completed is None or dt > latest_completed[0]):
            latest_completed = (dt, s_slug, t_slug)

    all_items: List[Dict[str, Any]] = []
    by_slug: Dict[str, Dict[str, Any]] = {}
    for subj in subjects_summary or []:
        slug = str(subj.get("slug") or "").strip().lower()
        topics = subj.get("topics") or []
        total_cnt = len(topics) or int((subj.get("_count") or {}).get("topics") or 0)
        done_set = completed_by_slug.get(slug, set())
        done_cnt = min(total_cnt, len(done_set)) if total_cnt > 0 else len(done_set)
        pct = round((done_cnt / total_cnt) * 100) if total_cnt > 0 else 0
        entry = {
            "slug": subj.get("slug") or slug,
            "name": subj.get("name") or slug.title(),
            "category": subj.get("category") or "Languages",
            "completedCount": done_cnt,
            "totalCount": total_cnt,
            "percentage": pct,
        }
        all_items.append(entry)
        by_slug[slug] = entry

    valid_slugs = set(by_slug.keys())
    track_slugs = _select_track_slugs(str(full_user.get("course") or ""), valid_slugs)

    started = [it for it in all_items if it["completedCount"] > 0]
    started.sort(key=lambda x: (-x["percentage"], -x["completedCount"], x["name"]))

    featured: List[Dict[str, Any]] = list(started[:4])
    featured_slugs = {it["slug"].lower() for it in featured}
    for s in track_slugs:
        if len(featured) >= 4:
            break
        if s not in featured_slugs and s in by_slug:
            featured.append(by_slug[s])
            featured_slugs.add(s)
    for it in all_items:
        if len(featured) >= 4:
            break
        if it["slug"].lower() not in featured_slugs:
            featured.append(it)
            featured_slugs.add(it["slug"].lower())

    tracked_set = {it["slug"].lower() for it in featured}
    for it in started:
        tracked_set.add(it["slug"].lower())

    tracked_done = sum(by_slug[s]["completedCount"] for s in tracked_set if s in by_slug)
    tracked_total = sum(by_slug[s]["totalCount"] for s in tracked_set if s in by_slug)
    overall_pct = round((tracked_done / tracked_total) * 100) if tracked_total > 0 else 0

    total_curriculum_lessons = sum(it["totalCount"] for it in all_items)
    total_completed_lessons = sum(it["completedCount"] for it in all_items)

    continue_url = "/notes"
    continue_label = "Browse Study Notes"
    if latest_completed:
        last_subj_slug = latest_completed[1]
        subj_raw = next((s for s in subjects_summary if str(s.get("slug") or "").lower() == last_subj_slug), None)
        if subj_raw:
            done_in_subj = completed_by_slug.get(last_subj_slug, set())
            next_topic = next(
                (t for t in (subj_raw.get("topics") or []) if str(t.get("slug") or "").lower() not in done_in_subj),
                None,
            )
            if next_topic:
                continue_url = f"/notes/{subj_raw['slug']}/{next_topic['slug']}"
                continue_label = f"{subj_raw['name']}: {next_topic['title']}"
            else:
                continue_url = f"/notes/{subj_raw['slug']}"
                continue_label = subj_raw["name"]
    elif track_slugs and track_slugs[0] in by_slug:
        first_subj = by_slug[track_slugs[0]]
        continue_url = f"/notes/{first_subj['slug']}"
        continue_label = first_subj["name"]

    return {
        "overallPercentage": overall_pct,
        "completedLessons": total_completed_lessons,
        "totalLessons": total_curriculum_lessons,
        "featuredCourses": featured,
        "allSubjects": all_items,
        "continueLearning": {
            "url": continue_url,
            "label": continue_label,
        },
    }


def compute_assignment_status(
    assignment: Dict[str, Any],
    submission: Optional[Dict[str, Any]],
    now: Optional[datetime] = None,
) -> Dict[str, str]:
    """Return canonical status badge key and label from submission & due date."""
    if submission:
        st = str(submission.get("status") or "").strip().upper()
        if st in ("COMPLETED", "ACCEPTED"):
            return {"statusKey": "completed", "statusLabel": "Completed"}
        if (
            st in ("REVIEWED", "GRADED")
            or submission.get("score") is not None
            or bool(str(submission.get("feedback") or "").strip())
        ):
            return {"statusKey": "reviewed", "statusLabel": "Reviewed"}
        return {"statusKey": "submitted", "statusLabel": "Submitted"}

    cur_now = now or utc_now_naive()
    due_dt = to_dt_or_none(assignment.get("dueDate"))
    if due_dt is not None and due_dt < cur_now:
        return {"statusKey": "overdue", "statusLabel": "Overdue"}
    return {"statusKey": "pending", "statusLabel": "Pending"}


def enrich_assignments_for_student(
    assignments: List[Dict[str, Any]],
    latest_submissions: Dict[str, Dict[str, Any]],
    now: Optional[datetime] = None,
) -> List[Dict[str, Any]]:
    cur_now = now or utc_now_naive()
    enriched: List[Dict[str, Any]] = []
    for a in assignments or []:
        sub = latest_submissions.get(a["id"])
        st_info = compute_assignment_status(a, sub, now=cur_now)
        enriched.append(
            {
                **a,
                "mySubmission": sub,
                "statusKey": st_info["statusKey"],
                "statusLabel": st_info["statusLabel"],
            }
        )
    return enriched


def build_recent_activities(
    user_doc: Dict[str, Any],
    progress_activities: List[Dict[str, Any]],
    coursework_assignments: List[Dict[str, Any]],
    certificates: List[Dict[str, Any]],
    streak_days: int = 1,
) -> List[Dict[str, Any]]:
    """Build real vertical timeline entries from DB progress, coursework submissions, certs, and join date."""
    events: List[Dict[str, Any]] = []

    icon_map = {
        "NOTE_COMPLETED": "book",
        "PROBLEM_SOLVED": "code",
        "CERTIFICATE_UNLOCKED": "award",
        "ACHIEVEMENT_UNLOCKED": "trophy",
        "ASSIGNMENT_SUBMITTED": "check",
    }

    for act in progress_activities or []:
        act_type = str(act.get("type") or "").upper()
        events.append(
            {
                "id": f"pa-{act.get('id') or len(events)}",
                "type": act_type,
                "icon": icon_map.get(act_type, "check"),
                "title": act.get("title") or "Learning activity recorded",
                "xpEarned": int(act.get("xpEarned") or 0),
                "createdAt": act.get("createdAt"),
            }
        )

    for asg in coursework_assignments or []:
        sub = asg.get("mySubmission")
        if not sub:
            continue
        events.append(
            {
                "id": f"asg-sub-{sub['id']}",
                "type": "ASSIGNMENT_SUBMITTED",
                "icon": "check",
                "title": f"Assignment {asg['statusLabel'].lower()}: {asg['title']}",
                "xpEarned": 0,
                "createdAt": sub.get("updatedAt") or sub.get("createdAt"),
            }
        )

    for cert in certificates or []:
        cert_uuid = str(cert.get("certificateUuid") or "")
        if cert_uuid.startswith("SKC-CERT-"):
            cert_dt = to_dt_or_none(cert.get("issueDate")) or user_doc.get("createdAt")
            events.append(
                {
                    "id": f"cert-{cert_uuid}",
                    "type": "CERTIFICATE_UNLOCKED",
                    "icon": "award",
                    "title": f"Certificate unlocked: {cert.get('courseName') or cert.get('title')}",
                    "xpEarned": 0,
                    "createdAt": cert_dt,
                }
            )

    if streak_days >= 2 and events:
        latest_ts = max((to_dt_or_none(ev.get("createdAt")) for ev in events if ev.get("createdAt")), default=None)
        events.append(
            {
                "id": f"streak-{streak_days}",
                "type": "ACHIEVEMENT_UNLOCKED",
                "icon": "trophy",
                "title": f"Coding streak active: {streak_days} Days in a Row!",
                "xpEarned": 0,
                "createdAt": latest_ts or user_doc.get("createdAt"),
            }
        )

    if user_doc.get("createdAt"):
        events.append(
            {
                "id": f"joined-{user_doc['id']}",
                "type": "JOINED_PLATFORM",
                "icon": "info",
                "title": "You joined SK KeyCode platform",
                "xpEarned": 0,
                "createdAt": user_doc.get("createdAt"),
            }
        )

    def _sort_key(item: Dict[str, Any]) -> Tuple[int, str]:
        dt = to_dt_or_none(item.get("createdAt"))
        return (int(dt.timestamp() * 1000) if dt else 0, str(item.get("id") or ""))

    events.sort(key=_sort_key, reverse=True)
    return events


def build_achievements_summary(
    progress_stats: Dict[str, Any],
    solved_count: int,
    completed_lessons_count: int,
    submitted_assignments_count: int,
    projects_count: int,
    unlocked_cert: Optional[Dict[str, Any]],
) -> Dict[str, Any]:
    xp = int(progress_stats.get("xp") or 0)
    streak_days = int(progress_stats.get("streakDays") or 1)

    milestones = [
        {
            "id": "streak",
            "title": "Coding Streak",
            "subtitle": f"{streak_days} Day{'s' if streak_days != 1 else ''} in a Row!",
            "description": "Learn or solve coding challenges on consecutive days to maintain your streak.",
            "unlocked": streak_days >= 2,
            "progressText": f"{streak_days} day streak",
        },
        {
            "id": "first_note",
            "title": "First Chapter Completed",
            "subtitle": f"{completed_lessons_count} Lesson{'s' if completed_lessons_count != 1 else ''} Read",
            "description": "Complete your first study note in the Learn curriculum.",
            "unlocked": completed_lessons_count >= 1,
            "progressText": f"{completed_lessons_count} completed",
        },
        {
            "id": "first_solve",
            "title": "Challenge Solver",
            "subtitle": f"{solved_count} Challenge{'s' if solved_count != 1 else ''} Solved",
            "description": "Pass all test cases on a coding challenge inside Practice.",
            "unlocked": solved_count >= 1,
            "progressText": f"{solved_count} / 100 solved",
        },
        {
            "id": "xp_100",
            "title": "100+ Coding XP",
            "subtitle": f"{xp} XP Earned",
            "description": "Accumulate 100 XP from completed notes and coding challenges.",
            "unlocked": xp >= 100,
            "progressText": f"{xp} XP",
        },
        {
            "id": "project_builder",
            "title": "Project Showcase",
            "subtitle": f"{projects_count} Project{'s' if projects_count != 1 else ''} Published",
            "description": "Add a personal or coursework software project to your portfolio.",
            "unlocked": projects_count >= 1,
            "progressText": f"{projects_count} projects",
        },
        {
            "id": "assignment_done",
            "title": "Assignment Contributor",
            "subtitle": f"{submitted_assignments_count} Submitted",
            "description": "Submit a solution to a published SK Classes assignment.",
            "unlocked": submitted_assignments_count >= 1,
            "progressText": f"{submitted_assignments_count} submitted",
        },
    ]

    if streak_days >= 2:
        featured = {
            "title": "Coding Streak",
            "subtitle": f"{streak_days} Days in a Row!",
            "caption": f"{xp} XP earned \u2022 Keep going! Unlock more achievements.",
            "unlocked": True,
        }
    elif solved_count >= 1 or completed_lessons_count >= 1 or xp > 0:
        featured = {
            "title": f"{xp} Coding XP Earned",
            "subtitle": f"{solved_count} Challenge{'s' if solved_count != 1 else ''} \u2022 {completed_lessons_count} Lesson{'s' if completed_lessons_count != 1 else ''}",
            "caption": f"Active {streak_days}-day streak \u2022 Keep learning to unlock more milestones!",
            "unlocked": True,
        }
    else:
        featured = {
            "title": "Start Your Coding Streak",
            "subtitle": "0 XP Earned \u2022 Day 1",
            "caption": "Complete notes or solve challenges to earn XP and unlock achievements.",
            "unlocked": False,
        }

    remaining = max(0, 10 - int(solved_count or 0))
    return {
        "featuredAchievement": featured,
        "milestones": milestones,
        "xp": xp,
        "streakDays": streak_days,
        "solvedCount": solved_count,
        "completedLessonsCount": completed_lessons_count,
        "certificate": unlocked_cert,
        "certificateUnlock": {
            "eligible": bool(unlocked_cert) or solved_count >= 10,
            "solvedCount": solved_count,
            "requiredCount": 10,
            "remaining": remaining,
        },
    }
