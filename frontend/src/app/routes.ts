import { createBrowserRouter } from "react-router";
import { Landing } from "./pages/Landing";
import { Login } from "./pages/Login";
import { PlanReview } from "./pages/PlanReview";
import { Execution } from "./pages/Execution";
import { Results } from "./pages/Results";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: Landing,
  },
  {
    path: "/login",
    Component: Login,
  },
  {
    path: "/plan/:id",
    Component: PlanReview,
  },
  {
    path: "/execution/:id",
    Component: Execution,
  },
  {
    path: "/results/:id",
    Component: Results,
  },
]);
