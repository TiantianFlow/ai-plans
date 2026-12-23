export class ValidationError extends Error {
  readonly issues: string[];

  constructor(issues: string[]) {
    super(issues.join("\n"));
    this.name = "ValidationError";
    this.issues = issues;
  }
}

export function issue(file: string, message: string): string {
  return `${file}: ${message}`;
}
