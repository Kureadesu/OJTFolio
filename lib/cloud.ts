import { fresh, type State, type Doc } from "./model";
type Entry = Omit<Doc, "file"> & { path: string; filename: string };
type RecordData = Omit<State, "docs"> & { docs: Entry[]; revision: number };
export class CloudError extends Error {}
export function explain(error: unknown) {
  return error instanceof CloudError
    ? error.message
    : "Could not sync the portfolio. Check your connection and retry.";
}
async function request(owner: string, body?: File | string, path?: string) {
  const response = await fetch(
    "/api/portfolio" + (path ? "?path=" + encodeURIComponent(path) : ""),
    {
      method: body === undefined ? "GET" : "POST",
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(110000),
      headers: {
        "x-ojt-owner": owner,
        ...(typeof body === "string"
          ? { "Content-Type": "application/json" }
          : {}),
      },
    },
  );
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new CloudError(
      data?.message ||
        (response.status === 413
          ? "File exceeds the hosting upload limit."
          : "Portfolio request failed. Please retry."),
    );
  }
  return response;
}
export async function readPortfolio(owner: string) {
  const record: RecordData | null = await (await request(owner)).json();
  const data = fresh();
  const paths = new Map<string, string>();
  if (record) {
    data.profile = { ...data.profile, ...record.profile };
    data.checked = record.checked;
    data.weeks = record.weeks;
    for (const { path, filename, ...entry } of record.docs) {
      // The checklist only needs metadata. Cache each private download in this session.
      let pending: Promise<File> | undefined;
      const resolve = () =>
        (pending ??= request(owner, undefined, path)
          .then(async (r) => {
            const blob = await r.blob();
            return new File([blob], filename, { type: blob.type });
          })
          .catch((error) => {
            pending = undefined;
            throw error;
          }));
      const type = /\.pdf$/i.test(filename)
        ? "application/pdf"
        : /\.png$/i.test(filename)
          ? "image/png"
          : "image/jpeg";
      data.docs.push({
        ...entry,
        file: {
          name: filename,
          type,
          resolve,
          arrayBuffer: async () => (await resolve()).arrayBuffer(),
        },
      });
      paths.set(entry.id, path);
    }
  }
  return { data, revision: record?.revision ?? 0, paths };
}
export type Session = Awaited<ReturnType<typeof readPortfolio>>;
export async function writePortfolio(
  owner: string,
  state: State,
  session: Session,
) {
  const paths = new Map<string, string>(),
    docs: Entry[] = [];
  for (const { file, ...entry } of state.docs) {
    let path = session.paths.get(entry.id);
    if (!path) {
      path = owner + "/" + crypto.randomUUID();
      await request(
        owner,
        file instanceof File ? file : await file.resolve(),
        path,
      );
    }
    paths.set(entry.id, path);
    docs.push({ ...entry, path, filename: file.name });
  }
  const removed = Array.from(session.paths)
    .filter(([id]) => !paths.has(id))
    .map(([, path]) => path);
  const response = await request(
    owner,
    JSON.stringify({
      expected: session.revision,
      payload: { ...state, docs },
      removed,
    }),
  );
  const result = await response.json();
  session.paths = paths;
  session.revision = result.revision;
  session.data = state;
  return result.cleanup as boolean;
}
