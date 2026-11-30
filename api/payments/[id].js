import { getCollections } from "../_lib/db.js";
import { handler, HttpError, json, lastPathSegment, parseObjectId } from "../_lib/http.js";

/** DELETE /api/payments/:id — deshace un pago registrado por error */
export const DELETE = handler(async (request) => {
  const _id = parseObjectId(lastPathSegment(request));
  const { payments } = await getCollections();
  const { deletedCount } = await payments.deleteOne({ _id });
  if (!deletedCount) throw new HttpError(404, "Pago no encontrado");
  return json({ ok: true });
});
