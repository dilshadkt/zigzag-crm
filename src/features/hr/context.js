import { createContext, useContext } from "react";

export const HrContext = createContext({ permissions: {}, meta: null });
export const useHr = () => useContext(HrContext);
