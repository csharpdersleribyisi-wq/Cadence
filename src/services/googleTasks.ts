import { GoogleTask, GoogleTaskList } from '../types/planner';

const TASKS_API_BASE = 'https://tasks.googleapis.com/tasks/v1';

export class ApiAuthError extends Error {
  constructor(message = 'Your Google Tasks session expired. Please sign in again.') {
    super(message);
    this.name = 'ApiAuthError';
  }
}

async function tasksFetch<T>(
  path: string,
  accessToken: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${TASKS_API_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (response.status === 401) {
    throw new ApiAuthError();
  }

  if (!response.ok) {
    let errorMessage = `Google Tasks request failed (${response.status})`;
    try {
      const errBody = await response.json();
      if (errBody?.error?.message) {
        errorMessage = errBody.error.message;
      }
    } catch {
      // Ignore parse failure
    }
    throw new Error(errorMessage);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

interface ListsResponse {
  items?: Array<{ id: string; title: string; updated?: string }>;
  nextPageToken?: string;
}

interface TasksResponse {
  items?: Array<{
    id: string;
    title?: string;
    notes?: string;
    status?: 'needsAction' | 'completed';
    due?: string;
    completed?: string;
    updated?: string;
    position?: string;
    parent?: string;
  }>;
  nextPageToken?: string;
}

export async function fetchTaskLists(accessToken: string): Promise<GoogleTaskList[]> {
  const lists: GoogleTaskList[] = [];
  let pageToken: string | undefined;

  do {
    const query = pageToken
      ? `?maxResults=100&pageToken=${encodeURIComponent(pageToken)}`
      : '?maxResults=100';
    const data = await tasksFetch<ListsResponse>(`/users/@me/lists${query}`, accessToken);
    if (data.items) {
      for (const item of data.items) {
        lists.push({
          id: item.id,
          title: item.title || 'Untitled List',
          updated: item.updated,
        });
      }
    }
    pageToken = data.nextPageToken;
  } while (pageToken);

  return lists;
}

export async function fetchTasksForList(
  accessToken: string,
  list: GoogleTaskList
): Promise<GoogleTask[]> {
  const tasks: GoogleTask[] = [];
  let pageToken: string | undefined;

  do {
    const params = new URLSearchParams({
      maxResults: '100',
      showCompleted: 'true',
      showHidden: 'true',
    });
    if (pageToken) {
      params.set('pageToken', pageToken);
    }

    const data = await tasksFetch<TasksResponse>(
      `/lists/${encodeURIComponent(list.id)}/tasks?${params.toString()}`,
      accessToken
    );

    if (data.items) {
      for (const item of data.items) {
        if (!item.title && !item.notes) continue;
        tasks.push({
          id: item.id,
          title: item.title || '(Untitled task)',
          notes: item.notes,
          status: item.status === 'completed' ? 'completed' : 'needsAction',
          due: item.due,
          completed: item.completed,
          updated: item.updated,
          position: item.position,
          parent: item.parent,
          listId: list.id,
          listTitle: list.title,
        });
      }
    }
    pageToken = data.nextPageToken;
  } while (pageToken);

  return tasks;
}

export async function fetchAllListsAndTasks(accessToken: string): Promise<{
  lists: GoogleTaskList[];
  tasks: GoogleTask[];
}> {
  const lists = await fetchTaskLists(accessToken);
  const taskGroups = await Promise.all(
    lists.map((list) => fetchTasksForList(accessToken, list))
  );
  return {
    lists,
    tasks: taskGroups.flat(),
  };
}

export async function patchTaskStatus(
  accessToken: string,
  listId: string,
  taskId: string,
  status: 'needsAction' | 'completed'
): Promise<Partial<GoogleTask>> {
  const body =
    status === 'completed'
      ? { status: 'completed', completed: new Date().toISOString() }
      : { status: 'needsAction', completed: null };

  return tasksFetch(
    `/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(taskId)}`,
    accessToken,
    {
      method: 'PATCH',
      body: JSON.stringify(body),
    }
  );
}

export async function createGoogleTask(
  accessToken: string,
  listId: string,
  listTitle: string,
  payload: { title: string; notes?: string; due?: string }
): Promise<GoogleTask> {
  const body: Record<string, string> = {
    title: payload.title.trim(),
  };
  if (payload.notes?.trim()) {
    body.notes = payload.notes.trim();
  }
  if (payload.due) {
    body.due = new Date(`${payload.due}T00:00:00.000Z`).toISOString();
  }

  const created = await tasksFetch<{
    id: string;
    title: string;
    notes?: string;
    status: 'needsAction' | 'completed';
    due?: string;
    updated?: string;
    position?: string;
  }>(`/lists/${encodeURIComponent(listId)}/tasks`, accessToken, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  return {
    id: created.id,
    title: created.title,
    notes: created.notes,
    status: created.status === 'completed' ? 'completed' : 'needsAction',
    due: created.due,
    updated: created.updated,
    position: created.position,
    listId,
    listTitle,
  };
}

export async function updateGoogleTask(
  accessToken: string,
  listId: string,
  taskId: string,
  payload: { title: string; notes?: string; due?: string }
): Promise<Partial<GoogleTask>> {
  const body: Record<string, string | null> = {
    title: payload.title.trim(),
    notes: payload.notes?.trim() ? payload.notes.trim() : null,
    due: payload.due ? new Date(`${payload.due}T00:00:00.000Z`).toISOString() : null,
  };

  return tasksFetch(
    `/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(taskId)}`,
    accessToken,
    {
      method: 'PATCH',
      body: JSON.stringify(body),
    }
  );
}

export async function deleteGoogleTask(
  accessToken: string,
  listId: string,
  taskId: string
): Promise<void> {
  await tasksFetch<void>(
    `/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(taskId)}`,
    accessToken,
    {
      method: 'DELETE',
    }
  );
}
