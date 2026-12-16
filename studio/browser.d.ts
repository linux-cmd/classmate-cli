declare module "*.py" {
  const text: string;
  export default text;
}
declare const Plotly: {
  purge(id: string): void;
  react(
    id: string,
    lines: object[],
    layout: object,
    options: object,
  ): Promise<void>;
};
