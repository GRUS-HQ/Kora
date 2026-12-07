import { createRouter, createWebHistory } from "vue-router";
import LoginView from "./views/LoginView.vue";
import TodayView from "./views/TodayView.vue";
import HistoryView from "./views/HistoryView.vue";
import StatsView from "./views/StatsView.vue";
import DataView from "./views/DataView.vue";
import SettingsView from "./views/SettingsView.vue";
import { getToken } from "./api";

export const router = createRouter({
	history: createWebHistory(),
	routes: [
		{ path: "/login", name: "login", component: LoginView },
		{ path: "/", name: "today", component: TodayView },
		{ path: "/history", name: "history", component: HistoryView },
		{ path: "/stats", name: "stats", component: StatsView },
		{ path: "/data", name: "data", component: DataView },
		{ path: "/settings", name: "settings", component: SettingsView },
		{ path: "/:pathMatch(.*)*", redirect: "/" },
	],
});

router.beforeEach((to) => {
	const authed = getToken() !== null;
	if (!authed && to.name !== "login") return { name: "login" };
	if (authed && to.name === "login") return { name: "today" };
});
