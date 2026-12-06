import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/connect";
import { getSession, fail, serverError } from "@/lib/auth";
import incidentModel from "@/models/incidentSchema";
import userModel from "@/models/userSchema";
import "@/models/categoriesSchema";

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session || session.role !== "admin") return fail("Unauthorized", 401);

    await connectDB();
    const timezone = "Asia/Manila";
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [totalUsers, totalIncidents, resolved, monthly, byCategory, response] =
      await Promise.all([
        userModel.countDocuments(),
        incidentModel.countDocuments(),
        incidentModel.countDocuments({ status: "resolved" }),
        incidentModel.aggregate([
          { $match: { createdAt: { $gte: start } } },
          {
            $group: {
              _id: {
                y: { $year: { date: "$createdAt", timezone } },
                m: { $month: { date: "$createdAt", timezone } },
              },
              count: { $sum: 1 },
            },
          },
        ]),
        incidentModel.aggregate([
          { $group: { _id: "$category", count: { $sum: 1 } } },
          {
            $lookup: {
              from: "categories",
              localField: "_id",
              foreignField: "_id",
              as: "cat",
            },
          },
          {
            $project: {
              count: 1,
              name: { $ifNull: [{ $arrayElemAt: ["$cat.categoryName", 0] }, "Unknown"] },
            },
          },
          { $sort: { count: -1 } },
        ]),
        incidentModel.aggregate([
          { $match: { acknowledgedAt: { $ne: null } } },
          {
            $group: {
              _id: null,
              avg: { $avg: { $subtract: ["$acknowledgedAt", "$createdAt"] } },
            },
          },
        ]),
      ]);

    const monthlyData = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
      const hit = monthly.find(
        (r) => r._id.y === d.getFullYear() && r._id.m === d.getMonth() + 1,
      );
      return {
        month: d.toLocaleString("en", { month: "short" }),
        incidents: hit?.count ?? 0,
      };
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          totalUsers,
          totalIncidents,
          incidentsThisMonth: monthlyData[5].incidents,
          avgResponseMs: Math.round(response[0]?.avg ?? 0),
          resolutionRate: totalIncidents
            ? Math.round((resolved / totalIncidents) * 1000) / 10
            : 0,
          monthly: monthlyData,
          categories: byCategory.map((c) => ({
            name: c.name as string,
            value: c.count as number,
            share: `${Math.round((c.count / totalIncidents) * 100)}%`,
          })),
        },
      },
      { status: 200 },
    );
  } catch (error) {
    return serverError(error);
  }
}