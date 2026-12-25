/**
 * @jest-environment jsdom
 */

import React from "react";
import type { UnknownAction, Store } from "@reduxjs/toolkit";
import AddScriptEventMenu from "components/script/menus/AddScriptEventMenu";
import type { ScriptEventDef } from "lib/scriptEventsHandlers/handlerTypes";
import type { RootState } from "store/storeTypes";
import { fireEvent, render, screen } from "../../../react-utils";

const scriptEventDef = (id: string, group: string) =>
  ({ id, name: id, groups: [group], fields: [] }) as unknown as ScriptEventDef;

const renderMenu = (events: ScriptEventDef[]) => {
  const noEntities = { entities: {}, ids: [] };
  const state = {
    engine: { defaultEngineFieldId: "" },
    project: {
      present: {
        entities: new Proxy({}, { get: () => noEntities }),
        settings: {
          disabledSceneTypeIds: [],
          favoriteEvents: [],
          scriptEventDefaultPresets: {},
          scriptEventPresets: {},
        },
      },
    },
    scriptEventDefs: {
      lookupWithPresets: Object.fromEntries(events.map((e) => [e.id, e])),
    },
  };
  const dispatch = jest.fn();
  render(
    <AddScriptEventMenu
      parentId="scene1"
      parentKey="script"
      parentType="scene"
      insertId=""
    />,
    {
      getState: () => state,
      dispatch,
      subscribe: () => () => {},
    } as unknown as Store<RootState, UnknownAction>,
  );
  return dispatch;
};

// The list of categories is still on screen while it slides away, so the second
// click of a double click lands on the same row
test.each([
  ["GROUP_A", "EVENT_A"],
  ["GROUP_B", "EVENT_B"],
])("double clicking the category %s only opens it", async (group, event) => {
  const errors: string[] = [];
  const onError = (e: ErrorEvent) => {
    e.preventDefault();
    errors.push(e.message);
  };
  window.addEventListener("error", onError);
  const dispatch = renderMenu([
    scriptEventDef("EVENT_A", "GROUP_A"),
    scriptEventDef("EVENT_B", "GROUP_B"),
  ]);

  const category = await screen.findByText(group);
  fireEvent.click(category);
  fireEvent.click(category);
  window.removeEventListener("error", onError);

  expect(errors).toEqual([]);
  expect(dispatch).not.toHaveBeenCalled();
  expect(screen.getByText(event)).toBeInTheDocument();
});
