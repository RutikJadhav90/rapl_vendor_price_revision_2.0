sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (Controller, Filter, FilterOperator, MessageToast, MessageBox) {
    "use strict";

    return Controller.extend("vendorpricerevision2.0.controller.VPRApproval", {

        onInit: function () {
            
            var oLocalModel = new sap.ui.model.json.JSONModel({ items: [] });
            this.getView().setModel(oLocalModel, "localModel");
            var oUIModel = new sap.ui.model.json.JSONModel({ 
                showApproveBtn: true, 
                showExtraColumns: false, 
                showConfirm: false});
            this.getView().setModel(oUIModel, "ui");
        },

        onNavBack: function () {
            this.getOwnerComponent().getRouter().navTo("RouteView1");                
        },

        onConfirm: function () {
            var oModel = this.getOwnerComponent().getModel("stepModel");
            oModel.setProperty("/step3", true);
            MessageToast.show("Confirm Successfully");
            this.getView().getModel("ui").setProperty("/showConfirm", false);
            // this.getOwnerComponent().getRouter().navTo("VPRRequest");
            // MessageToast.show("Confirmed Successfully",{
            //         onClose: () => {
            //             this.getOwnerComponent().getRouter().navTo("VPRRequest");
            //         }
            //     }
            // );
        },

        onToggleColumns: function () {
            var oUIModel = this.getView().getModel("ui");
            var bCurrent = oUIModel.getProperty("/showExtraColumns");
            oUIModel.setProperty("/showExtraColumns", !bCurrent);
        },

        onExecute: function () {
            var that = this;
            var oView = this.getView();
            var VPRNO_input = this.byId("VPRNO_input").getValue();

            if (!VPRNO_input) {
                MessageToast.show("Please Enter VPR NO");
                return;
            }

            var oFilter = new Filter("VPRNO", FilterOperator.EQ, VPRNO_input);

            oView.setBusy(true);

            this.getView().getModel("YY1_NEWVPRCBO_CDS").read("/YY1_NEWVPRCBO", {
                filters: [oFilter],
                success: function (oData) {

                    var results = oData.results || [];
                    that.getView().getModel("ui").setProperty("/showApproveBtn", true);

                    var oTotals = {
                        VPRNO: "Total",
                        GRNQty: 0,
                        MIROQTY: 0,
                        PurRetQty: 0,
                        DeltaAmt: 0,
                        InvAmtwoTax: 0,
                        TotalInvAmt: 0
                    };

                    results.forEach(function (item) {
                        oTotals.GRNQty += Number(item.GRNQty) || 0;
                        oTotals.MIROQTY += Number(item.MIROQTY) || 0;
                        oTotals.PurRetQty += Number(item.PurRetQty) || 0;
                        oTotals.DeltaAmt += Number(item.DeltaAmt) || 0;
                        oTotals.InvAmtwoTax += Number(item.InvAmtwoTax) || 0;
                        oTotals.TotalInvAmt += Number(item.TotalInvAmt) || 0;
                    });

                    oTotals.isTotal = true;
                    results.push(oTotals);

                    that.getView().getModel("localModel").setProperty("/items", results);
                    oView.setBusy(false);
                },
                error: function () {
                    MessageToast.show("Error fetching data");
                    oView.setBusy(false);
                },
                complete: function () {
                }
            });
        },

        Decimal: function (value, isTotal) {

            if (isTotal) {
                return "";
            }

            if (value === null || value === undefined || value === "") {
                return "";
            }

            var num = Number(value);
            if (isNaN(num)) {
                return "";
            }

            return num.toFixed(2);
        },

        ApproveRecords: function () {

            var that = this;
            var oView = this.getView();
            var oModel = this.getView().getModel("YY1_NEWVPRCBO_CDS");
            var aData = this.getView().getModel("localModel").getProperty("/items");

            if (!aData || aData.length === 0) {
                MessageToast.show("No records found");
                return;
            }

            var aAlreadyApproved = aData.filter(function(row){
                return row.PurchaseApproved === "true";
            });

            if (aAlreadyApproved.length > 0) {
                var aVprNos = [...new Set(aAlreadyApproved.map(item => item.VPRNO))];
                MessageBox.error("VPR No Already Approved: " + aVprNos.join(", "));
                return;
            }

            var aValidData = aData.filter(function(row){
                return row.VPRNO !== "Total";
            });


            oView.setBusy(true);
            var aPromises = [];

            aValidData.forEach(function (item) {

                var sPath = "/YY1_NEWVPRCBO(guid'" + item.SAP_UUID + "')";

                var payload = {
                    PurchaseApproved: "true"
                };

                var p = new Promise(function (resolve, reject) {

                    oModel.update(sPath, payload, {
                        success: function (oData) {
                            resolve(oData);
                        },
                        error: function (oError) {
                            reject(oError);
                        }
                    });

                });

                aPromises.push(p);
            });

            Promise.allSettled(aPromises).then(function (results) {
                oView.setBusy(false);
                var successCount = results.filter(r => r.status === "fulfilled").length;
                var failCount = results.filter(r => r.status === "rejected").length;
                if (failCount > 0) {
                    MessageBox.error("Some records failed to update");
                } else {
                    MessageBox.success("Approved Successfully");
                    that.getView().getModel("ui").setProperty("/showApproveBtn", false);
                    that.getView().getModel("ui").setProperty("/showConfirm", true);
                }
                }).catch(function () {
                    oView.setBusy(false);
            });
        },

        // CreateRecprds: async function () {

        //     var that = this;
        //     var oView = this.getView();
        //     var oModel = oView.getModel("localModel");
        //     var aData = oModel.getProperty("/items");

        //     if (!aData || aData.length === 0) {
        //         MessageToast.show("No records available");
        //         return;
        //     }

        //     oView.setBusy(true);

        //     var success = 0;
        //     var failed = 0;

        //     for (var i = 0; i < aData.length; i++) {

        //         var item = aData[i];

        //         var payload = {

        //             ConditionTable: "017",
        //             ConditionType: item.CondType,
        //             ConditionRateValue: item.NewPrice,
        //             ConditionRateValueUnit: "INR",

        //             to_PurgPrcgCndnRecdValidity: [{
        //                 ConditionValidityStartDate: that._formatDateForOData(item.CondFromDt),
        //                 ConditionValidityEndDate: that._formatDateForOData(item.CondTODt),
        //                 ConditionType: item.CondType,
        //                 Supplier: item.Supplier,
        //                 Material: item.MaterialNo,
        //                 Plant: item.Plant,
        //                 PurchasingOrganization: "1000",
        //                 PurchasingInfoRecordCategory: "0"
        //             }]
        //         };

        //         try {

        //             var result = await that.createData("API_PURGPRCGCONDITIONRECORD_SRV","A_PurgPrcgConditionRecord",payload);

        //             if (result && result.ConditionRecord) {
        //                 aData[i].NewConditionrecord = result.ConditionRecord;
        //             }

        //             success++;

        //         } catch (error) {
        //             console.error("Creation failed for row", i, error);
        //             failed++;
        //         }
        //     }

        //     oModel.setProperty("/items", aData);
        //     oModel.refresh(true);
        //     oView.setBusy(false);
        //     MessageBox.information("Condition Record Creation Completed\n\nSuccess: " + success + "\nFailed: " + failed);
        // },

        // createData: function (modelName, entitySetPath, payload) {

        //     return new Promise((resolve, reject) => {

        //         var oModel = this.getView().getModel(modelName);

        //         if (!entitySetPath.startsWith("/")) {
        //             entitySetPath = "/" + entitySetPath;
        //         }

        //         oModel.create(entitySetPath, payload, {
        //             method: "POST",
        //             success: function (oData) {
        //                 resolve(oData);
        //             },
        //             error: function (oError) {
        //                 reject(oError);
        //             }
        //         });
        //     });
        // },

        _formatDateForOData: function(date){
            if(!date) return null;
            var d = new Date(date);
            var year = d.getFullYear();
            var month = String(d.getMonth()+1).padStart(2,'0');
            var day = String(d.getDate()).padStart(2,'0');
            return year + "-" + month + "-" + day + "T00:00:00";
        },
    });
});