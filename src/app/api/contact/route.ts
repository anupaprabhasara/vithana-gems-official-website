import { sendMessage } from "@/server/enquiries";
import { answerEnquiry } from "@/server/enquiry-request";

export const maxDuration = 30;

export const POST = (request: Request) => answerEnquiry(request, sendMessage);
