// For task lists that filter in the browser. The API puts each item's
// department (from its task category) on `item.department`, or null.

export const getDepartmentOptions = (items = []) => {
  const byId = new Map();
  let withoutDepartment = false;
  items.forEach((item) => {
    if (item.department?._id) byId.set(item.department._id, item.department);
    else withoutDepartment = true;
  });
  const departments = [...byId.values()].sort((a, b) =>
    String(a.name).localeCompare(String(b.name))
  );
  if (departments.length && withoutDepartment) {
    departments.push({ _id: "none", name: "No department" });
  }
  return departments;
};

export const matchesDepartment = (item, selected = []) =>
  selected.length === 0 || selected.includes(item.department?._id || "none");
