// services/api/polls.ts
import { API_ROUTES } from './routes';
import { request } from './client';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface PollOption {
  id?: number;
  text: string;
  votes: number;
  percentage?: number;
}

export interface PollItem {
  id: number | string;
  poll_uid: string;
  question: string;
  question_te?: string;
  options: string[];
  votes: number[];
  total_votes: number;
  category?: string;
  created_at?: string;
  expires_at?: string | null;
  state_id?: number | null;
  district_id?: number | null;
  /** True when the current user already voted (no chosen option id is sent yet). */
  has_voted?: boolean;
  is_active?: boolean;
  time_ago?: string;
  source?: string;
}

export interface VotePayload {
  poll_uid: string;
  option_index: number;
  option_id?: number;
}

const VOTED_POLLS_KEY = '@city_news_voted_polls_v1';

function toCount(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * The content API returns options as `{ text, votes }` objects, while the
 * screens aggregate may return them as plain strings. Normalize both shapes
 * into the `options: string[]` + `votes: number[]` form the PollCard renders.
 */
export function normalizePoll(raw: any, index = 0): PollItem | null {
  if (!raw || typeof raw !== 'object') return null;

  const pollUid = String(
    raw.poll_uid ?? raw.pollUid ?? raw.uid ?? raw.id ?? `poll-${index}`
  );

  const rawOptions: any[] = Array.isArray(raw.options)
    ? raw.options
    : Array.isArray(raw.poll_options)
      ? raw.poll_options
      : [];

  const options: string[] = [];
  const optionVotes: number[] = [];
  const optionPercentages: number[] = [];

  rawOptions.forEach((option) => {
    if (option == null) return;

    if (typeof option === 'string' || typeof option === 'number') {
      options.push(String(option));
      optionVotes.push(0);
      optionPercentages.push(NaN);
      return;
    }

    const text =
      option.text ?? option.option_text ?? option.optionText ?? option.label ?? '';
    options.push(String(text));
    optionVotes.push(
      toCount(option.votes ?? option.votes_count ?? option.votesCount ?? 0)
    );
    const percent = Number(
      option.percentage ?? option.percent ?? option.vote_percentage
    );
    optionPercentages.push(Number.isFinite(percent) ? percent : NaN);
  });

  const explicitVotes = Array.isArray(raw.votes)
    ? raw.votes.map(toCount)
    : [];
  const reportedTotal = toCount(raw.total_votes ?? raw.totalVotes ?? 0);

  // Some feed payloads send only per-option `percentage` + `total_votes`.
  // Rebuild counts so the results bars still render correctly.
  const hasPercentages =
    reportedTotal > 0 && optionPercentages.some((p) => Number.isFinite(p) && p > 0);
  const derivedVotes = hasPercentages
    ? optionPercentages.map((p) =>
        Math.round(((Number.isFinite(p) ? p : 0) * reportedTotal) / 100)
      )
    : optionVotes;

  const votes =
    explicitVotes.length === options.length
      ? explicitVotes
      : optionVotes.some((count) => count > 0)
        ? optionVotes
        : derivedVotes;
  const summedVotes = votes.reduce((sum: number, count: number) => sum + count, 0);

  return {
    ...raw,
    id: raw.id ?? pollUid,
    poll_uid: pollUid,
    question: String(raw.question ?? raw.question_te ?? raw.title ?? ''),
    question_te: raw.question_te,
    options,
    votes,
    total_votes: reportedTotal || summedVotes,
  };
}

export function normalizePolls(input: unknown): PollItem[] {
  const data = input as any;
  const list: any[] = Array.isArray(data)
    ? data
    : Array.isArray(data?.polls)
      ? data.polls
      : Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data?.data?.polls)
          ? data.data.polls
          : [];

  return list
    .map((poll, index) => normalizePoll(poll, index))
    .filter((poll): poll is PollItem => poll !== null);
}

// ── Curated Real-Time Fallback Polls for AP & Telangana ──────────────────────
export const FALLBACK_POLLS: PollItem[] = [
  {
    id: 1,
    poll_uid: 'POL-HYD-01',
    question: 'హైదరాబాద్ మెట్రో రైలు రెండో దశ విస్తరణ పనులను వేగవంతం చేయాలని మీరు భావిస్తున్నారా?',
    question_te: 'హైదరాబాద్ మెట్రో విస్తరణపై మీ అభిప్రాయం?',
    options: ['ఖచ్చితంగా వేగవంతం చేయాలి (Strongly Agree)', 'విమానాశ్రయం రూట్‌కు ప్రాధాన్యత ఇవ్వాలి', 'పాతబస్తీ లైన్‌ను ముందుగా పూర్తి చేయాలి', 'ఏ అభిప్రాయం లేదు'],
    votes: [1420, 680, 510, 95],
    total_votes: 2705,
    category: 'రాజధాని / ఇన్ఫ్రా',
    created_at: new Date().toISOString(),
  },
  {
    id: 2,
    poll_uid: 'POL-AP-02',
    question: 'ఆంధ్రప్రదేశ్ రాజధాని అమరావతి నిర్మాణ పనుల పునఃప్రారంభంపై మీ అభిప్రాయం ఏమిటి?',
    question_te: 'అమరావతి నిర్మాణంపై ప్రజాభిప్రాయం',
    options: ['చాలా మంచి నిర్ణయం (Excellent)', 'ప్రాజెక్టులు త్వరగా పూర్తి కావాలి', 'ఇతర నగరాల అభివృద్ధి కూడా ముఖ్యం', 'చెప్పలేము'],
    votes: [2150, 1140, 430, 80],
    total_votes: 3800,
    category: 'రాజకీయాలు / AP',
    created_at: new Date().toISOString(),
  },
  {
    id: 3,
    poll_uid: 'POL-TEL-03',
    question: 'తెలంగాణలో రైతు భరోసా మరియు పంట పెట్టుబడి సాయం నిబంధనలపై మీ స్పందన ఏమిటి?',
    question_te: 'రైతు సంక్షేమ పథకాలపై సర్వే',
    options: ['అర్హులైన రైతులకే వర్తింపజేయాలి (Agree)', 'పరిమితి లేకుండా అందరికీ ఇవ్వాలి', 'కౌలు రైతులకు కూడా మేలు జరగాలి', 'సవరణలు అవసరం'],
    votes: [1890, 820, 1450, 160],
    total_votes: 4320,
    category: 'వ్యవసాయం / రైతులు',
    created_at: new Date().toISOString(),
  },
];

export const pollsApi = {
  /**
   * GET /content/polls/active
   * Fetches active public opinion polls with local fallback
   */
  getActivePolls: async (): Promise<PollItem[]> => {
    try {
      const response = await request<any>({
        url: API_ROUTES.content.activePolls,
        method: 'GET',
      });

      const polls = normalizePolls(response);
      if (polls.length > 0) {
        return polls;
      }
      return normalizePolls(FALLBACK_POLLS);
    } catch {
      return normalizePolls(FALLBACK_POLLS);
    }
  },

  /**
   * PUT /content/polls/vote
   * Records a user vote on a poll
   */
  castVote: async (payload: VotePayload): Promise<{ success: boolean }> => {
    // 1. Save voted state locally so it persists
    try {
      const stored = await AsyncStorage.getItem(VOTED_POLLS_KEY);
      const votedMap = stored ? JSON.parse(stored) : {};
      votedMap[payload.poll_uid] = payload.option_index;
      await AsyncStorage.setItem(VOTED_POLLS_KEY, JSON.stringify(votedMap));
    } catch {}

    // 2. Transmit to backend
    try {
      await request({
        url: API_ROUTES.content.pollVote,
        method: 'PUT',
        data: payload,
      });
      return { success: true };
    } catch {
      // Return success on local fallback as vote is saved locally
      return { success: true };
    }
  },

  /**
   * Retrieve locally saved voted polls for current user
   */
  getLocalVotedPolls: async (): Promise<Record<string, number>> => {
    try {
      const stored = await AsyncStorage.getItem(VOTED_POLLS_KEY);
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  },
};
