let workspaceId = Number(localStorage.getItem('workspaceId')) || null;
export const getWorkspaceId = () => workspaceId;
export const setWorkspaceId = (id) => { workspaceId = id; id ? localStorage.setItem('workspaceId', id) : localStorage.removeItem('workspaceId'); };
