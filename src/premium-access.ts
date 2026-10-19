import { useAPI } from "./api";
export function usePremiumAccess() {
  return useAPI<{ active: boolean }>("/billing/access").data?.active === true;
}
