import { site } from "./index";
import { planRefs } from "./compute";
import { langPaths } from "./text";

export const modelPaths = () =>
  langPaths().flatMap(({ params, props }) => site.models.map((model) => ({ params: { ...params, model: model.id }, props: { ...props, model } })));

export const planPaths = () =>
  langPaths().flatMap(({ params, props }) => planRefs(site).map((ref) => ({ params: { ...params, plan: ref.key }, props: { ...props, ref } })));
