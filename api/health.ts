interface ServerlessResponse {
  status: (code: number) => ServerlessResponse;
  setHeader: (name: string, value: string) => void;
  json: (body: unknown) => void;
}

export default function handler(_req: unknown, res: ServerlessResponse) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.status(200).json({ ok: true });
}
