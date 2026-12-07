import { createRouter, createWebHistory } from "vue-router";
import LoginView from "./views/LoginView.vue";
import TodayView from "./views/TodayView.vue";
import { getToken } from "./api";

export const router = createRouter({
	history: createWebHistory(),
	routes: [
		{ path: "/login", name: "login", component: LoginView },
		{ path: "/", name: "today", component: TodayView },
		{ path: "/:pathMatch(.*)*", redirect: "/" },
	],
});

router.beforeEach((to) => {
	const authed = getToken() !== null;
	if (!authed && to.name !== "login") return { name: "login" };
	if (authed && to.name === "login") return { name: "today" };
});
